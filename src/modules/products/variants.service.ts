import { Injectable, NotFoundException, BadRequestException, Optional } from '@nestjs/common';
import { VariantsRepository } from './variants.repository';
import { ProductsRepository } from './products.repository';
import { CreateVariantDto } from './dto/create-variant.dto';
import { UpdateVariantDto } from './dto/update-variant.dto';
import { VariantAttributeDto } from './dto/variant-attribute.dto';
import { ProductsService } from './products.service';
import { mapVariantRow } from './products.mapper';
import { isDiscountsEnabledForTenant } from '@Common/utils/tenant-features.util';
import { HtmlCacheInvalidationService } from '@Modules/storefront-html/services/html-cache-invalidation.service';
import { invalidateProductHtmlCache } from '@Common/utils/invalidate-product-html-cache.util';
import { tenantLocalStorage } from '@DataAccess/tenant-context/tenant-context';

@Injectable()
export class VariantsService {
  constructor(
    private readonly variantsRepo: VariantsRepository,
    private readonly productsRepo: ProductsRepository,
    private readonly productsService: ProductsService,
    @Optional()
    private readonly htmlCacheInvalidation?: HtmlCacheInvalidationService,
  ) {}

  async findByProduct(productId: number) {
    await this.ensureProduct(productId);
    const product = await this.productsRepo.findDetailById(productId);
    if (!product) throw new NotFoundException(`Product ${productId} not found`);

    const flags = {
      showMrp: product.product.show_mrp ?? false,
      discountsEnabled: isDiscountsEnabledForTenant(),
    };

    return product.variants.map((v) =>
      mapVariantRow(
        { ...v, attributes: product.extras.variantAttrs[v.id] ?? [] },
        flags,
        product.product.name,
      ),
    );
  }

  async findOne(productId: number, variantId: number) {
    const list = await this.findByProduct(productId);
    const found = list.find((v) => v.id === variantId);
    if (!found) {
      throw new NotFoundException(`Variant ${variantId} not found on product ${productId}`);
    }
    return found;
  }

  async create(productId: number, dto: CreateVariantDto) {
    await this.ensureProduct(productId);
    const core = await this.productsRepo.getSlugAndName(productId);
    if (!core) throw new NotFoundException(`Product ${productId} not found`);

    const resolved = await this.productsService.resolveVariantAttributes(
      dto.attributes ?? [],
    );

    const row = await this.variantsRepo.create(productId, core.slug, dto, resolved);
    this.invalidateProductDetailHtmlCache(core.slug, core.brand_slug);
    return this.findOne(productId, row.id);
  }

  async update(productId: number, variantId: number, dto: UpdateVariantDto) {
    const existing = await this.variantsRepo.findById(productId, variantId);
    if (!existing) {
      throw new NotFoundException(`Variant ${variantId} not found`);
    }

    const core = await this.productsRepo.getSlugAndName(productId);
    if (!core) throw new NotFoundException(`Product ${productId} not found`);

    const existingDetail = dto.attributes === undefined
      ? await this.findOne(productId, variantId)
      : null;

    const merged: CreateVariantDto = {
      price: dto.price ?? Number(existing.selling_price),
      tradePrice:
        dto.tradePrice !== undefined
          ? dto.tradePrice
          : existing.trade_price != null
            ? Number(existing.trade_price)
            : undefined,
      discountPercent:
        dto.discountPercent !== undefined
          ? dto.discountPercent
          : existing.discount_percent != null
            ? Number(existing.discount_percent)
            : undefined,
      stockQuantity: dto.stockQuantity ?? existing.stock_quantity ?? 0,
      isActive: dto.isActive ?? existing.is_active ?? true,
      attributes:
        dto.attributes !== undefined
          ? dto.attributes
          : (existingDetail?.attributes ?? []).map((a: VariantAttributeDto) => ({
              attributeTypeId: a.attributeTypeId,
              ...(a.attributeValueId
                ? { attributeValueId: a.attributeValueId }
                : {}),
              ...(a.value ? { value: a.value } : {}),
            })),
    };

    if (merged.price < 0) {
      throw new BadRequestException('Invalid price');
    }

    const resolved = await this.productsService.resolveVariantAttributes(
      merged.attributes,
    );

    const row = await this.variantsRepo.update(
      productId,
      variantId,
      core.slug,
      merged,
      resolved,
    );

    if (!row) {
      throw new NotFoundException(`Variant ${variantId} not found`);
    }

    this.invalidateProductDetailHtmlCache(core.slug, core.brand_slug);
    return this.findOne(productId, variantId);
  }

  async remove(productId: number, variantId: number) {
    await this.ensureProduct(productId);
    const core = await this.productsRepo.getSlugAndName(productId);
    const deleted = await this.variantsRepo.delete(productId, variantId);
    if (!deleted) {
      throw new NotFoundException(`Variant ${variantId} not found`);
    }
    if (core?.slug) {
      this.invalidateProductDetailHtmlCache(core.slug, core.brand_slug);
    }
    return { id: variantId, deleted: true };
  }

  private invalidateProductDetailHtmlCache(
    slug: string | null | undefined,
    brandSlug?: string | null,
  ): void {
    const tenantId = tenantLocalStorage.getStore()?.id;
    invalidateProductHtmlCache(this.htmlCacheInvalidation, tenantId, slug, brandSlug);
  }

  private async ensureProduct(productId: number) {
    const row = await this.productsRepo.findProductRow(productId);
    if (!row) {
      throw new NotFoundException(`Product ${productId} not found`);
    }
  }
}
