import { Injectable, NotFoundException, BadRequestException, Logger, Optional, Inject, forwardRef } from '@nestjs/common';
import { ProductsRepository, ResolvedVariantAttribute } from './products.repository';
import { CreateProductDto } from './dto/create-product.dto';
import { UpdateProductDto } from './dto/update-product.dto';
import { ProductListQueryDto } from './dto/product-list-query.dto';
import { ParsedQuery } from '@Common/query/parsed-query.types';
import { resolveProductListQuery } from './query/product-list-query.resolver';
import { ProductListExecutionContext } from './query/product-query.translator';
import { buildPaginatedResponse } from '@Common/query/query-response.util';
import { ProductListFacetsDto } from './dto/product-list-facets.dto';
import { CreateVariantDto } from './dto/create-variant.dto';
import { VariantAttributeDto } from './dto/variant-attribute.dto';
import { AttributeValueResolverService } from './services/attribute-value-resolver.service';
import { mapProductDetail, mapProductListItem } from './products.mapper';
import { isReservedAttributeTypeName } from './constants/reserved-attribute-names';
import { Kysely } from 'kysely';
import { DATABASE_CONNECTION } from '@DataAccess/database.constants';
import { DB } from '@DataAccess/database.types';
import { tenantLocalStorage } from '@DataAccess/tenant-context/tenant-context';
import { isDiscountsEnabledForTenant } from '@Common/utils/tenant-features.util';
import { getCatalogLifecycleStatus } from '@Common/utils/catalog-lifecycle';
import { runDbOperation } from '@Common/utils/database-error.util';
import { assertRestorable } from '@Common/utils/lifecycle-guards.util';
import { logLifecycleAction, logTransactionFailure } from '@Common/utils/lifecycle-log.util';
import { TenantOwnershipService } from '@Common/services/tenant-ownership.service';
import { ProductAttributeDto } from './dto/product-attribute.dto';
import { HtmlCacheInvalidationService } from '@Modules/storefront-html/services/html-cache-invalidation.service';
import { invalidateHomepageHtmlCache } from '@Common/utils/invalidate-homepage-cache.util';
import {
  invalidateCategoryHtmlCacheForCategoryId,
} from '@Common/utils/invalidate-category-html-cache.util';
import {
  invalidateBrandHtmlCacheForBrandId,
} from '@Common/utils/invalidate-brand-html-cache.util';
import { CategoriesService } from '@Modules/categories/categories.service';
import { enrichProductCategoryTaxonomy } from '@Modules/categories/product-category-taxonomy.util';
import { BrandsService } from '@Modules/brands/brands.service';
import { CampaignsService } from '@Modules/campaigns/campaigns.service';
import {
  invalidateCampaignHtmlCacheForProductImpact,
} from '@Common/utils/invalidate-campaign-html-cache.util';
import { invalidateProductHtmlCache } from '@Common/utils/invalidate-product-html-cache.util';

@Injectable()
export class ProductsService {
  private readonly logger = new Logger(ProductsService.name);

  constructor(
    private readonly repository: ProductsRepository,
    private readonly attributeResolver: AttributeValueResolverService,
    private readonly ownership: TenantOwnershipService,
    private readonly categoriesService: CategoriesService,
    @Inject(DATABASE_CONNECTION) private readonly db: Kysely<DB>,
    @Optional()
    private readonly htmlCacheInvalidation?: HtmlCacheInvalidationService,
    @Optional()
    private readonly brandsService?: BrandsService,
    @Optional()
    @Inject(forwardRef(() => CampaignsService))
    private readonly campaignsService?: CampaignsService,
  ) {}

  private get tenantId(): number {
    const store = tenantLocalStorage.getStore();
    if (!store) throw new Error('Tenant context required');
    return store.id;
  }

  private get discountsEnabled(): boolean {
    return isDiscountsEnabledForTenant();
  }

  private invalidateProductCategoryHtmlCache(categoryId: number | null | undefined): void {
    void invalidateCategoryHtmlCacheForCategoryId(
      this.htmlCacheInvalidation,
      this.tenantId,
      this.categoriesService,
      categoryId,
    );
  }

  private invalidateProductBrandHtmlCache(brandId: number | null | undefined): void {
    void invalidateBrandHtmlCacheForBrandId(
      this.htmlCacheInvalidation,
      this.tenantId,
      this.brandsService,
      brandId,
    );
  }

  private invalidateProductDetailHtmlCache(
    slug: string | null | undefined,
    brandSlug?: string | null,
  ): void {
    invalidateProductHtmlCache(this.htmlCacheInvalidation, this.tenantId, slug, brandSlug);
  }

  private invalidateProductCampaignHtmlCache(
    categoryId: number | null | undefined,
    brandId: number | null | undefined,
    productId: number | null | undefined,
  ): void {
    void (async () => {
      let variantIds: number[] = [];
      if (productId) {
        const rows = await this.db
          .selectFrom('product_variants')
          .select('id')
          .where('product_id', '=', productId)
          .where('tenant_id', '=', this.tenantId)
          .execute();
        variantIds = rows.map((row) => Number(row.id)).filter(Boolean);
      }
      await invalidateCampaignHtmlCacheForProductImpact(
        this.htmlCacheInvalidation,
        this.tenantId,
        this.campaignsService,
        { categoryId, brandId, productId, variantIds },
      );
    })();
  }

  async create(dto: CreateProductDto) {
    this.validateProductDto(dto);
    await this.assertCategoryAndBrand(dto.categoryId, dto.brandId);
    await this.assertProductAttributes(dto.attributes ?? [], dto.categoryId);
    const resolved = await this.resolveAllVariantAttributes(
      dto.variants ?? [],
      'create',
      dto.categoryId,
    );

    try {
      const id = await runDbOperation(
        () => this.repository.create(dto, resolved),
        { entity: 'product' },
      );
      logLifecycleAction(this.logger, 'product', 'create', id, this.tenantId);
      invalidateHomepageHtmlCache(this.htmlCacheInvalidation, this.tenantId);
      this.invalidateProductCategoryHtmlCache(dto.categoryId);
      this.invalidateProductBrandHtmlCache(dto.brandId);
      const created = await this.findOne(id);
      this.invalidateProductDetailHtmlCache(created.slug);
      this.invalidateProductCampaignHtmlCache(
        created.categoryId,
        created.brandId,
        created.id,
      );
      return created;
    } catch (error) {
      logTransactionFailure(this.logger, 'product', 'create', error);
      throw error;
    }
  }

  async update(id: number, dto: UpdateProductDto) {
    const existing = await this.repository.findProductRow(id);
    if (!existing) {
      throw new NotFoundException(`Product ${id} not found`);
    }

    if (getCatalogLifecycleStatus(existing.is_active, existing.deleted_at) === 'deleted') {
      throw new BadRequestException('Archived products cannot be updated');
    }

    if (dto.name !== undefined && !dto.name.trim()) {
      throw new BadRequestException('Product name is required');
    }

    if (dto.categoryId && dto.brandId) {
      await this.assertCategoryAndBrand(dto.categoryId, dto.brandId);
    } else if (dto.categoryId || dto.brandId) {
      await this.assertCategoryAndBrand(
        dto.categoryId ?? existing.category_id,
        dto.brandId ?? existing.brand_id,
      );
    }

    if (dto.variants) {
      this.validateVariants(dto.variants);
    }

    if (dto.attributes !== undefined) {
      await this.assertProductAttributes(
        dto.attributes,
        dto.categoryId ?? existing.category_id,
      );
    }

    const productCategoryId = dto.categoryId ?? existing.category_id;
    const productBrandId = dto.brandId ?? existing.brand_id;

    const resolved = dto.variants
      ? await this.resolveAllVariantAttributes(
          dto.variants,
          'update',
          productCategoryId,
        )
      : new Map();

    try {
      await runDbOperation(
        () => this.repository.update(id, dto, resolved),
        { entity: 'product' },
      );
      logLifecycleAction(this.logger, 'product', 'update', id, this.tenantId);
      invalidateHomepageHtmlCache(this.htmlCacheInvalidation, this.tenantId);
      this.invalidateProductCategoryHtmlCache(productCategoryId);
      if (dto.categoryId && dto.categoryId !== existing.category_id) {
        this.invalidateProductCategoryHtmlCache(existing.category_id);
      }
      this.invalidateProductBrandHtmlCache(productBrandId);
      if (dto.brandId && dto.brandId !== existing.brand_id) {
        this.invalidateProductBrandHtmlCache(existing.brand_id);
      }
      const updated = await this.findOne(id);
      this.invalidateProductDetailHtmlCache(updated.slug);
      if (existing.slug && updated.slug && existing.slug !== updated.slug) {
        this.invalidateProductDetailHtmlCache(existing.slug);
      }
      this.invalidateProductCampaignHtmlCache(
        updated.categoryId,
        updated.brandId,
        updated.id,
      );
      if (dto.categoryId && dto.categoryId !== existing.category_id) {
        this.invalidateProductCampaignHtmlCache(
          existing.category_id,
          existing.brand_id,
          id,
        );
      }
      if (dto.brandId && dto.brandId !== existing.brand_id) {
        this.invalidateProductCampaignHtmlCache(
          productCategoryId,
          existing.brand_id,
          id,
        );
      }
      return updated;
    } catch (error) {
      logTransactionFailure(this.logger, 'product', 'update', error);
      throw error;
    }
  }

  async findOne(id: number, options?: { includeArchived?: boolean }) {
    const detail = await this.repository.findDetailById(id, options);
    if (!detail) {
      throw new NotFoundException(`Product ${id} not found`);
    }
    const mapped = mapProductDetail(detail.product, detail.variants, detail.extras, {
      discountsEnabled: this.discountsEnabled,
    });
    return enrichProductCategoryTaxonomy(this.categoriesService, mapped);
  }

  private buildListExecutionContext(
    query: ProductListQueryDto,
    pipeParsed?: ParsedQuery,
  ): ProductListExecutionContext {
    const resolved = resolveProductListQuery(query, pipeParsed);
    return {
      ...resolved,
      runtime: {
        tenantId: this.tenantId,
        discountsEnabled: this.discountsEnabled,
      },
    };
  }

  async findFacets(
    query: ProductListQueryDto,
    pipeParsed?: ParsedQuery,
  ): Promise<ProductListFacetsDto> {
    const context = this.buildListExecutionContext(query, pipeParsed);
    return this.repository.findFacetIds(context);
  }

  async findFacetsForCampaign(
    scope: {
      targetType: string;
      categoryIds: number[];
      brandIds: number[];
      productIds: number[];
      variantIds: number[];
    },
    query: ProductListQueryDto,
    pipeParsed?: ParsedQuery,
  ): Promise<ProductListFacetsDto> {
    const context = this.buildListExecutionContext({ ...query, purchasable: true }, pipeParsed);
    return this.repository.findFacetIds(context, scope);
  }

  async findAll(query: ProductListQueryDto, pipeParsed?: ParsedQuery) {
    const context = this.buildListExecutionContext(query, pipeParsed);
    const { rows, variants, pagination } = await this.repository.search(context);
    const data = rows.map((row) => {
      const productVariants = variants.filter((v) => v.product_id === row.id);
      return mapProductListItem(row, productVariants, {
        discountsEnabled: this.discountsEnabled,
      });
    });
    return buildPaginatedResponse(data, pagination);
  }

  async findAllForCampaign(
    scope: {
      targetType: string;
      categoryIds: number[];
      brandIds: number[];
      productIds: number[];
      variantIds: number[];
    },
    query: ProductListQueryDto,
    pipeParsed?: ParsedQuery,
  ) {
    const context = this.buildListExecutionContext({ ...query, purchasable: true }, pipeParsed);
    const { rows, variants, pagination } = await this.repository.searchForCampaign(
      context,
      scope,
    );
    const data = rows.map((row) => {
      const productVariants = variants.filter((v) => v.product_id === row.id);
      return mapProductListItem(row, productVariants, {
        discountsEnabled: this.discountsEnabled,
      });
    });
    return buildPaginatedResponse(data, pagination);
  }

  async archive(id: number) {
    const existing = await this.repository.findProductRow(id);
    const archivedId = await this.repository.archive(id);
    if (!archivedId) {
      throw new NotFoundException(`Product ${id} not found`);
    }
    logLifecycleAction(this.logger, 'product', 'archive', id, this.tenantId);
    invalidateHomepageHtmlCache(this.htmlCacheInvalidation, this.tenantId);
    this.invalidateProductDetailHtmlCache(existing?.slug);
    this.invalidateProductCategoryHtmlCache(existing?.category_id);
    this.invalidateProductBrandHtmlCache(existing?.brand_id);
    this.invalidateProductCampaignHtmlCache(
      existing?.category_id,
      existing?.brand_id,
      id,
    );
    return this.findOne(id, { includeArchived: true });
  }

  /** @deprecated Use archive() */
  async remove(id: number) {
    return this.archive(id);
  }

  async restore(id: number) {
    const existing = await this.db
      .selectFrom('products')
      .select(['id', 'deleted_at'])
      .where('id', '=', id)
      .where('tenant_id', '=', this.tenantId)
      .executeTakeFirst();

    if (!existing) {
      throw new NotFoundException(`Product ${id} not found`);
    }
    assertRestorable(existing, 'products');

    try {
      const restored = await runDbOperation(
        () => this.repository.restore(id),
        { entity: 'product', restore: true },
      );
      if (!restored) {
        throw new NotFoundException(`Product ${id} not found`);
      }
      logLifecycleAction(this.logger, 'product', 'restore', id, this.tenantId);
      invalidateHomepageHtmlCache(this.htmlCacheInvalidation, this.tenantId);
      const restoredProduct = await this.findOne(id);
      this.invalidateProductDetailHtmlCache(restoredProduct?.slug);
      this.invalidateProductCategoryHtmlCache(restoredProduct?.categoryId);
      this.invalidateProductBrandHtmlCache(restoredProduct?.brandId);
      this.invalidateProductCampaignHtmlCache(
        restoredProduct?.categoryId,
        restoredProduct?.brandId,
        restoredProduct?.id,
      );
      return restoredProduct;
    } catch (error) {
      logTransactionFailure(this.logger, 'product', 'restore', error);
      throw error;
    }
  }

  async bulkCreate(products: CreateProductDto[]) {
    const created: unknown[] = [];
    for (const dto of products) {
      created.push(await this.create(dto));
    }
    return created;
  }

  private validateProductDto(dto: CreateProductDto) {
    if (!dto.name?.trim()) {
      throw new BadRequestException('Product name is required');
    }
    if (!dto.categoryId || dto.categoryId <= 0) {
      throw new BadRequestException('Valid categoryId is required');
    }
    if (!dto.brandId || dto.brandId <= 0) {
      throw new BadRequestException('Valid brandId is required');
    }
    this.validateVariants(dto.variants ?? []);
  }

  private validateVariants(variants: CreateVariantDto[]) {
    if (!variants.length) {
      throw new BadRequestException('At least one variant is required');
    }

    for (const v of variants) {
      if (v.price == null || Number(v.price) < 0) {
        throw new BadRequestException('Each variant must have a valid price');
      }
      if (
        v.tradePrice != null &&
        Number(v.tradePrice) >= 0 &&
        Number(v.tradePrice) > Number(v.price)
      ) {
        throw new BadRequestException(
          'Trade price cannot be greater than selling price',
        );
      }
    }
  }

  private async resolveAllVariantAttributes(
    variants: CreateVariantDto[],
    mode: 'create' | 'update',
    categoryId?: number,
  ): Promise<Map<string, ResolvedVariantAttribute[]>> {
    const map = new Map<string, ResolvedVariantAttribute[]>();

    for (let i = 0; i < variants.length; i++) {
      const v = variants[i];
      const key =
        mode === 'update' && v.id && v.id > 0 ? `id:${v.id}` : `new:${i}`;
      map.set(
        key,
        await this.resolveVariantAttributes(v.attributes ?? [], categoryId),
      );
    }

    return map;
  }

  async resolveVariantAttributes(
    attributes: VariantAttributeDto[],
    categoryId?: number,
  ): Promise<ResolvedVariantAttribute[]> {
    const resolved: ResolvedVariantAttribute[] = [];

    for (const attr of attributes) {
      if (!attr.attributeTypeId || attr.attributeTypeId <= 0) continue;

      const type = await this.db
        .selectFrom('attribute_types')
        .select(['id', 'name', 'data_type', 'category_id'])
        .where('tenant_id', '=', this.tenantId)
        .where('id', '=', attr.attributeTypeId)
        .executeTakeFirst();

      if (!type) {
        throw new BadRequestException(`Attribute type ${attr.attributeTypeId} not found`);
      }

      if (
        categoryId &&
        type.category_id != null &&
        type.category_id !== categoryId
      ) {
        throw new BadRequestException(
          `Attribute type "${type.name}" is not available for this product category`,
        );
      }

      if (isReservedAttributeTypeName(type.name)) {
        throw new BadRequestException(
          `Attribute type "${type.name}" is reserved for core pricing fields`,
        );
      }

      let valueId = attr.attributeValueId ?? 0;
      if (!valueId && attr.value?.trim()) {
        valueId = await this.attributeResolver.getOrCreateVariantValue(
          attr.attributeTypeId,
          attr.value,
        );
      }

      if (valueId > 0) {
        await this.ownership.assertAttributeValueIds([valueId], attr.attributeTypeId);
        resolved.push({
          attributeTypeId: attr.attributeTypeId,
          attributeValueId: valueId,
        });
      }
    }

    return resolved;
  }

  private async assertCategoryAndBrand(categoryId: number, brandId: number) {
    await this.ownership.assertCatalogIds('category', [categoryId]);
    await this.ownership.assertCatalogIds('brand', [brandId]);

    const linkedBrands = await this.db
      .selectFrom('category_brands')
      .select('brand_id')
      .where('tenant_id', '=', this.tenantId)
      .where('category_id', '=', categoryId)
      .execute();

    if (linkedBrands.length > 0) {
      const allowed = new Set(linkedBrands.map((row) => row.brand_id));
      if (!allowed.has(brandId)) {
        throw new BadRequestException(
          'Selected brand is not linked to the chosen category',
        );
      }
    }
  }

  private async assertProductAttributes(
    attrs: ProductAttributeDto[],
    categoryId: number,
  ) {
    const typeIds = attrs
      .map((a) => a.attributeTypeId)
      .filter((id): id is number => !!id && id > 0);
    await this.ownership.assertAttributeTypeIds(typeIds);

    if (typeIds.length) {
      const types = await this.db
        .selectFrom('attribute_types')
        .select(['id', 'name', 'category_id'])
        .where('tenant_id', '=', this.tenantId)
        .where('id', 'in', typeIds)
        .execute();

      for (const type of types) {
        if (type.category_id != null && type.category_id !== categoryId) {
          throw new BadRequestException(
            `Attribute type "${type.name}" is not available for this product category`,
          );
        }
      }
    }

    for (const attr of attrs) {
      if (attr.attributeValueId && attr.attributeValueId > 0 && attr.attributeTypeId) {
        await this.ownership.assertAttributeValueIds(
          [attr.attributeValueId],
          attr.attributeTypeId,
        );
      }
    }
  }
}
