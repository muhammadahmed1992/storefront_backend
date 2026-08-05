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
import { ProductIngredientDto } from '@Modules/products/dto/product-ingredient.dto';
import { CreateVariantDto } from '@Modules/products/dto/create-variant.dto';
import { VariantAttributeDto } from '@Modules/products/dto/variant-attribute.dto';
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

    const ingredients: ProductIngredientDto[] = [];
    for (let i = 0; i < definition.ingredients.length; i++) {
      const ingredientName = definition.ingredients[i]!;
      const ingredientId = await this.resourceResolver.getOrCreateIngredient(ingredientName);
      ingredients.push({
        ingredientId,
        concentration: ingredientName,
        displayOrder: i + 1,
      });
    }

    const images: ProductImageDto[] = resolveProductImages(definition.images, productSlug).map(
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
      ingredients,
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
