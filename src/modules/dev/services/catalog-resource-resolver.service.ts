import { Injectable, Inject, NotFoundException, Logger } from '@nestjs/common';
import { Kysely } from 'kysely';
import { DATABASE_CONNECTION } from '@DataAccess/database.constants';
import { DB } from '@DataAccess/database.types';
import { tenantLocalStorage } from '@DataAccess/tenant-context/tenant-context';
import { CategoriesService } from '@Modules/categories/categories.service';
import { BrandsService } from '@Modules/brands/brands.service';
import { AttributesService } from '@Modules/attributes/attributes.service';
import { generateSlug } from '@Modules/products/utils/slug.util';
import { CreateCategoryDto } from '@Modules/categories/dto/create-category.dto';
import { CreateBrandDto } from '@Modules/brands/dto/create-brand.dto';

interface ResolvedCatalogResources {
  brandId: number;
  brandSlug: string;
  brandName: string;
  categoryId: number;
  sizeAttributeTypeId: number;
  tagsAttributeTypeId: number;
  seoMetaTitleTypeId: number;
  seoMetaDescriptionTypeId: number;
  seoKeywordsTypeId: number;
  seoCanonicalPathTypeId: number;
}

@Injectable()
export class CatalogResourceResolver {
  private readonly logger = new Logger(CatalogResourceResolver.name);
  private readonly categoryCache = new Map<string, number>();
  private readonly ingredientCache = new Map<string, number>();
  private attributeCache: Omit<
    ResolvedCatalogResources,
    'brandId' | 'brandSlug' | 'brandName' | 'categoryId'
  > | null = null;

  constructor(
    @Inject(DATABASE_CONNECTION) private readonly db: Kysely<DB>,
    private readonly categoriesService: CategoriesService,
    private readonly brandsService: BrandsService,
    private readonly attributesService: AttributesService,
  ) {}

  private get tenantId(): number {
    const store = tenantLocalStorage.getStore();
    if (!store) throw new Error('Tenant context required');
    return store.id;
  }

  async resolveBrand(
    vendorId: number | undefined,
    catalogBrandName: string,
  ): Promise<{
    brandId: number;
    brandSlug: string;
    brandName: string;
  }> {
    if (vendorId) {
      const existingById = await this.db
        .selectFrom('brands')
        .select(['id', 'name', 'slug'])
        .where('tenant_id', '=', this.tenantId)
        .where('id', '=', vendorId)
        .where('deleted_at', 'is', null)
        .executeTakeFirst();

      if (existingById) {
        return {
          brandId: existingById.id,
          brandSlug: String(existingById.slug ?? generateSlug(existingById.name)),
          brandName: String(existingById.name),
        };
      }

      this.logger.warn(
        `Brand id ${vendorId} not found for tenant ${this.tenantId}; creating or reusing catalog brand "${catalogBrandName}"`,
      );
    }

    return this.findOrCreateBrandByName(catalogBrandName);
  }

  private async findOrCreateBrandByName(brandName: string): Promise<{
    brandId: number;
    brandSlug: string;
    brandName: string;
  }> {
    const normalizedName = brandName.trim() || 'Pharmaceris';
    const slug = generateSlug(normalizedName);

    const existing = await this.db
      .selectFrom('brands')
      .select(['id', 'name', 'slug'])
      .where('tenant_id', '=', this.tenantId)
      .where('slug', '=', slug)
      .where('deleted_at', 'is', null)
      .executeTakeFirst();

    if (existing) {
      return {
        brandId: existing.id,
        brandSlug: String(existing.slug ?? slug),
        brandName: String(existing.name),
      };
    }

    const dto: CreateBrandDto = {
      name: normalizedName,
      slug,
      description: `${normalizedName} catalog brand`,
    };
    const created = await this.brandsService.create(dto, this.tenantId);
    this.logger.log(`Created brand "${normalizedName}" (id ${created.id}) for tenant ${this.tenantId}`);

    return {
      brandId: Number(created.id),
      brandSlug: String(created.slug ?? slug),
      brandName: String(created.name),
    };
  }

  async resolveCategory(categoryPath: string[], brandId: number): Promise<number> {
    const cacheKey = categoryPath.join('>');
    const cached = this.categoryCache.get(cacheKey);
    if (cached) return cached;

    let parentId: number | undefined;
    let categoryId = 0;

    for (const segment of categoryPath) {
      const slug = generateSlug(segment);
      const scopedKey = `${parentId ?? 'root'}:${slug}`;
      const scopedCached = this.categoryCache.get(scopedKey);
      if (scopedCached) {
        categoryId = scopedCached;
        await this.ensureCategoryBrandLink(categoryId, brandId);
        parentId = categoryId;
        continue;
      }

      const existing = await this.db
        .selectFrom('categories')
        .select(['id'])
        .where('tenant_id', '=', this.tenantId)
        .where('slug', '=', slug)
        .where('parent_id', parentId ? '=' : 'is', parentId ?? null)
        .executeTakeFirst();

      if (existing?.id) {
        categoryId = existing.id;
        await this.ensureCategoryBrandLink(categoryId, brandId);
      } else {
        const dto: CreateCategoryDto = {
          name: segment,
          slug,
          parentId,
          isActive: true,
          brandIds: [brandId],
        };
        const created = await this.categoriesService.create(dto, this.tenantId);
        categoryId = Number(created.id);
      }

      this.categoryCache.set(scopedKey, categoryId);
      parentId = categoryId;
    }

    this.categoryCache.set(cacheKey, categoryId);
    return categoryId;
  }

  async resolveAttributeTypes(): Promise<
    Omit<ResolvedCatalogResources, 'brandId' | 'brandSlug' | 'brandName' | 'categoryId'>
  > {
    if (this.attributeCache) {
      return this.attributeCache;
    }

    const sizeAttributeTypeId = await this.ensureAttributeType({
      name: 'Size',
      display_name: 'Size',
      data_type: 'select',
      creates_variants: true,
      is_searchable: true,
      is_filterable: true,
    });

    const tagsAttributeTypeId = await this.ensureAttributeType({
      name: 'Tags',
      display_name: 'Tags',
      data_type: 'text',
      creates_variants: false,
      is_searchable: true,
      is_filterable: true,
    });

    const seoMetaTitleTypeId = await this.ensureAttributeType({
      name: 'SEO Meta Title',
      display_name: 'SEO Meta Title',
      data_type: 'text',
      creates_variants: false,
    });

    const seoMetaDescriptionTypeId = await this.ensureAttributeType({
      name: 'SEO Meta Description',
      display_name: 'SEO Meta Description',
      data_type: 'textarea',
      creates_variants: false,
    });

    const seoKeywordsTypeId = await this.ensureAttributeType({
      name: 'SEO Keywords',
      display_name: 'SEO Keywords',
      data_type: 'text',
      creates_variants: false,
    });

    const seoCanonicalPathTypeId = await this.ensureAttributeType({
      name: 'SEO Canonical Path',
      display_name: 'SEO Canonical Path',
      data_type: 'text',
      creates_variants: false,
    });

    this.attributeCache = {
      sizeAttributeTypeId,
      tagsAttributeTypeId,
      seoMetaTitleTypeId,
      seoMetaDescriptionTypeId,
      seoKeywordsTypeId,
      seoCanonicalPathTypeId,
    };

    return this.attributeCache;
  }

  async getOrCreateIngredient(name: string): Promise<number> {
    const normalized = name.trim();
    if (!normalized) {
      throw new NotFoundException('Ingredient name is required');
    }

    const cached = this.ingredientCache.get(normalized.toLowerCase());
    if (cached) return cached;

    const slug = generateSlug(normalized);
    const existing = await this.db
      .selectFrom('ingredients')
      .select('id')
      .where('tenant_id', '=', this.tenantId)
      .where('slug', '=', slug)
      .executeTakeFirst();

    if (existing?.id) {
      this.ingredientCache.set(normalized.toLowerCase(), existing.id);
      return existing.id;
    }

    const row = await this.db
      .insertInto('ingredients')
      .values({
        tenant_id: this.tenantId,
        name: normalized,
        slug,
        description: null,
        concentration_type: null,
      })
      .returning('id')
      .executeTakeFirstOrThrow();

    this.ingredientCache.set(normalized.toLowerCase(), row.id);
    return row.id;
  }

  async productSlugExists(slug: string): Promise<boolean> {
    const row = await this.db
      .selectFrom('products')
      .select('id')
      .where('tenant_id', '=', this.tenantId)
      .where('slug', '=', slug)
      .executeTakeFirst();
    return !!row;
  }

  async ensureUniqueProductSlug(baseSlug: string): Promise<string> {
    let candidate = baseSlug;
    let suffix = 2;
    while (await this.productSlugExists(candidate)) {
      candidate = `${baseSlug}-${suffix}`;
      suffix += 1;
    }
    return candidate;
  }

  private async ensureCategoryBrandLink(categoryId: number, brandId: number): Promise<void> {
    const existing = await this.db
      .selectFrom('category_brands')
      .select('brand_id')
      .where('tenant_id', '=', this.tenantId)
      .where('category_id', '=', categoryId)
      .where('brand_id', '=', brandId)
      .executeTakeFirst();

    if (existing) return;

    await this.db
      .insertInto('category_brands')
      .values({
        tenant_id: this.tenantId,
        category_id: categoryId,
        brand_id: brandId,
      })
      .execute();
  }

  private async ensureAttributeType(input: {
    name: string;
    display_name: string;
    data_type: string;
    creates_variants?: boolean;
    is_searchable?: boolean;
    is_filterable?: boolean;
  }): Promise<number> {
    const slug = generateSlug(input.name);
    const existing = await this.db
      .selectFrom('attribute_types')
      .select('id')
      .where('tenant_id', '=', this.tenantId)
      .where('slug', '=', slug)
      .executeTakeFirst();

    if (existing?.id) {
      return existing.id;
    }

    const created = await this.attributesService.createAttributeType(this.tenantId, {
      name: input.name,
      slug,
      display_name: input.display_name,
      data_type: input.data_type,
      creates_variants: input.creates_variants ?? false,
      is_searchable: input.is_searchable ?? false,
      is_filterable: input.is_filterable ?? false,
    });

    return Number(created.id);
  }
}

export type { ResolvedCatalogResources };
