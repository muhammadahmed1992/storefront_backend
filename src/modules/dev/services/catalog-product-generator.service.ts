import { Injectable, Logger } from '@nestjs/common';
import { Inject } from '@nestjs/common';
import { Kysely } from 'kysely';
import { DATABASE_CONNECTION } from '@DataAccess/database.constants';
import { DB } from '@DataAccess/database.types';
import { tenantLocalStorage } from '@DataAccess/tenant-context/tenant-context';
import { ProductsService } from '@Modules/products/products.service';
import { CreateProductDto } from '@Modules/products/dto/create-product.dto';
import { ProductAttributeDto } from '@Modules/products/dto/product-attribute.dto';
import { ProductImageDto } from '@Modules/products/dto/product-image.dto';
import { CreateVariantDto } from '@Modules/products/dto/create-variant.dto';
import { VariantAttributeDto } from '@Modules/products/dto/variant-attribute.dto';
import { formatIngredientsAttributeValue } from '@Modules/products/utils/ingredients-attribute.util';
import { generateSlug } from '@Modules/products/utils/slug.util';
import { CatalogParserService } from '../catalog/catalog-parser.service';
import { CatalogProduct, GenerateProductsResult } from '../catalog/catalog-product.types';
import { CatalogResourceResolver } from './catalog-resource-resolver.service';
import { resolveCatalogProductDefinitions } from '../utils/sibling-product.generator';
import { buildVariantProfiles } from '../utils/variant-profile.generator';
import { resolveProductImages } from '../utils/placeholder-image.util';
import { buildCatalogSeoFields } from '../utils/catalog-seo.util';

@Injectable()
export class CatalogProductGeneratorService {
  private readonly logger = new Logger(CatalogProductGeneratorService.name);

  constructor(
    private readonly catalogParser: CatalogParserService,
    private readonly resourceResolver: CatalogResourceResolver,
    private readonly productsService: ProductsService,
    @Inject(DATABASE_CONNECTION) private readonly db: Kysely<DB>,
  ) {}

  private get tenantId(): number {
    const store = tenantLocalStorage.getStore();
    if (!store) throw new Error('Tenant context required');
    return store.id;
  }

  async generate(vendorId: number | undefined, count: number): Promise<GenerateProductsResult> {
    const catalog = await this.catalogParser.loadDefaultCatalog();
    const definitions = resolveCatalogProductDefinitions(catalog, count);
    const catalogBrandName = catalog[0]?.brandName ?? 'Pharmaceris';
    const brand = await this.resourceResolver.resolveBrand(vendorId, catalogBrandName);
    const attributeTypes = await this.resourceResolver.resolveAttributeTypes();

    let created = 0;
    let variantsCreated = 0;
    let skipped = 0;

    for (const definition of definitions) {
      const baseSlug = generateSlug(definition.name);
      if (await this.resourceResolver.productSlugExists(baseSlug)) {
        skipped += 1;
        continue;
      }

      const productSlug = await this.resourceResolver.ensureUniqueProductSlug(baseSlug);
      const categoryId = await this.resourceResolver.resolveCategory(
        definition.categoryPath,
        brand.brandId,
      );

      const seo = buildCatalogSeoFields({
        productName: definition.name,
        shortDescription: definition.shortDescription,
        brandName: brand.brandName,
        brandSlug: brand.brandSlug,
        productSlug,
        tags: definition.tags,
      });

      const variantProfiles = buildVariantProfiles(
        productSlug,
        definition.shortDescription,
        `${this.tenantId}:${brand.brandId}:${definition.name}`,
      );

      const dto = await this.buildCreateProductDto({
        definition,
        productSlug,
        categoryId,
        brandId: brand.brandId,
        attributeTypes,
        seo,
        variantProfiles,
      });

      const product = await this.productsService.create(dto);
      created += 1;
      variantsCreated += dto.variants.length;

      await this.persistVariantShippingMetadata(
        Number(product.id),
        dto.variants,
        variantProfiles,
      );
    }

    this.logger.log(
      `Generated ${created}/${count} products (${variantsCreated} variants, ${skipped} skipped) for brand ${brand.brandName} (${brand.brandId})`,
    );

    return {
      requested: count,
      created,
      variantsCreated,
      skipped,
    };
  }

  async clearGenerated(vendorId: number | undefined): Promise<{
    brandId: number;
    brandName: string;
    deleted: number;
  }> {
    const catalog = await this.catalogParser.loadDefaultCatalog();
    const catalogBrandName = catalog[0]?.brandName ?? 'Pharmaceris';
    const brand = await this.resourceResolver.resolveBrand(vendorId, catalogBrandName);

    const productRows = await this.db
      .selectFrom('products')
      .select('id')
      .where('tenant_id', '=', this.tenantId)
      .where('brand_id', '=', brand.brandId)
      .execute();

    const productIds = productRows.map((row) => row.id);
    if (!productIds.length) {
      this.logger.log(
        `No generated products to remove for brand ${brand.brandName} (${brand.brandId})`,
      );
      return { brandId: brand.brandId, brandName: brand.brandName, deleted: 0 };
    }

    const variantRows = await this.db
      .selectFrom('product_variants')
      .select('id')
      .where('tenant_id', '=', this.tenantId)
      .where('product_id', 'in', productIds)
      .execute();
    const variantIds = variantRows.map((row) => row.id);

    await this.db.transaction().execute(async (trx) => {
      if (variantIds.length) {
        await trx
          .deleteFrom('campaign_targets')
          .where('tenant_id', '=', this.tenantId)
          .where('target_type', '=', 'variant')
          .where('target_id', 'in', variantIds)
          .execute();
      }

      await trx
        .deleteFrom('campaign_targets')
        .where('tenant_id', '=', this.tenantId)
        .where('target_type', '=', 'product')
        .where('target_id', 'in', productIds)
        .execute();

      await trx
        .deleteFrom('order_items')
        .where('product_id', 'in', productIds)
        .execute();

      await trx
        .deleteFrom('products')
        .where('tenant_id', '=', this.tenantId)
        .where('id', 'in', productIds)
        .execute();
    });

    this.logger.log(
      `Removed ${productIds.length} products for brand ${brand.brandName} (${brand.brandId})`,
    );

    return {
      brandId: brand.brandId,
      brandName: brand.brandName,
      deleted: productIds.length,
    };
  }

  private async buildCreateProductDto(input: {
    definition: CatalogProduct;
    productSlug: string;
    categoryId: number;
    brandId: number;
    attributeTypes: Awaited<ReturnType<CatalogResourceResolver['resolveAttributeTypes']>>;
    seo: ReturnType<typeof buildCatalogSeoFields>;
    variantProfiles: ReturnType<typeof buildVariantProfiles>;
  }): Promise<CreateProductDto> {
    const { definition, productSlug, categoryId, brandId, attributeTypes, seo, variantProfiles } =
      input;

    const images: ProductImageDto[] = resolveProductImages(productSlug).map(
      (imageUrl, index) => ({
        imageUrl,
        altText: definition.name,
        isPrimary: index === 0,
        displayOrder: index + 1,
      }),
    );

    const attributes: ProductAttributeDto[] = [
      {
        attributeTypeId: attributeTypes.tagsAttributeTypeId,
        valueString: definition.tags.join(', '),
      },
      {
        attributeTypeId: attributeTypes.seoMetaTitleTypeId,
        valueString: seo.metaTitle,
      },
      {
        attributeTypeId: attributeTypes.seoMetaDescriptionTypeId,
        valueText: seo.metaDescription,
      },
      {
        attributeTypeId: attributeTypes.seoKeywordsTypeId,
        valueString: seo.keywords.join(', '),
      },
      {
        attributeTypeId: attributeTypes.seoCanonicalPathTypeId,
        valueString: seo.canonicalPath,
      },
    ];

    if (definition.ingredients.length) {
      attributes.push({
        attributeTypeId: attributeTypes.ingredientsAttributeTypeId,
        valueText: formatIngredientsAttributeValue(definition.ingredients),
      });
    }

    const variants: CreateVariantDto[] = variantProfiles.map((profile) => {
      const variantAttributes: VariantAttributeDto[] = [
        {
          attributeTypeId: attributeTypes.sizeAttributeTypeId,
          value: profile.sizeLabel,
        },
      ];

      const variant: CreateVariantDto = {
        price: profile.price,
        stockQuantity: profile.stock,
        isActive: true,
        attributes: variantAttributes,
      };

      if (profile.salePrice != null) {
        variant.discountPercent = Number(
          (((profile.price - profile.salePrice) / profile.price) * 100).toFixed(2),
        );
      }

      return variant;
    });

    return {
      name: definition.name,
      slug: productSlug,
      description: definition.longDescription,
      categoryId,
      brandId,
      isActive: true,
      attributes,
      images,
      variants,
    };
  }

  private async persistVariantShippingMetadata(
    productId: number,
    variants: CreateVariantDto[],
    profiles: ReturnType<typeof buildVariantProfiles>,
  ): Promise<void> {
    const rows = await this.db
      .selectFrom('product_variants')
      .select(['id', 'sku'])
      .where('tenant_id', '=', this.tenantId)
      .where('product_id', '=', productId)
      .orderBy('created_at', 'asc')
      .execute();

    for (let i = 0; i < rows.length; i++) {
      const variant = rows[i];
      const profile = profiles[i];
      if (!variant || !profile) continue;

      const metadata = {
        barcode: profile.barcode,
        weightKg: profile.weightKg,
        dimensionsCm: {
          length: profile.lengthCm,
          width: profile.widthCm,
          height: profile.heightCm,
        },
        size: profile.sizeLabel,
        sku: variant.sku,
      };

      await this.db
        .insertInto('variant_additional_contents')
        .values({
          tenant_id: this.tenantId,
          variant_id: variant.id,
          title: 'Shipping metadata',
          content_type: 'shipping_metadata',
          body: JSON.stringify(metadata),
          display_order: 1,
        })
        .execute();
    }
  }
}
