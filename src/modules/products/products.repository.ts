import { Injectable, Inject, BadRequestException } from '@nestjs/common';
import { Kysely, sql } from 'kysely';
import { DATABASE_CONNECTION } from '@DataAccess/database.constants';
import { DB } from '@DataAccess/database.types';
import { BaseRepository } from '@DataAccess/base.repository';
import { CreateProductDto } from './dto/create-product.dto';
import { UpdateProductDto } from './dto/update-product.dto';
import { buildPaginationMeta } from '@Common/query/pagination.util';
import { CreateVariantDto } from './dto/create-variant.dto';
import { ProductAttributeDto } from './dto/product-attribute.dto';
import { ProductImageDto } from './dto/product-image.dto';
import { generateSlug } from './utils/slug.util';
import { buildVariantSku } from './utils/variant-sku.builder';
import { applyNotDeleted } from '@Common/utils/soft-delete';
import {
  applyProductListFilters,
  applyProductListOrderBy,
  ProductListExecutionContext,
} from './query/product-query.translator';
import { excludeFacetFilters } from './query/product-list-facets.util';
import { ProductListFacetsDto } from './dto/product-list-facets.dto';

export interface ResolvedVariantAttribute {
  attributeTypeId: number;
  attributeValueId: number;
}

@Injectable()
export class ProductsRepository extends BaseRepository {
  constructor(@Inject(DATABASE_CONNECTION) db: Kysely<DB>) {
    super(db);
  }

  private productReviewAverageSelect() {
    return sql<number>`(
      SELECT COALESCE(AVG(r.rating)::numeric(3,2), 0)
      FROM product_reviews r
      WHERE r.product_id = p.id
        AND r.tenant_id = ${sql.lit(this.tenantId)}
        AND r.status = 'approved'
    )`.as('average_rating');
  }

  private productReviewCountSelect() {
    return sql<number>`(
      SELECT COUNT(*)::int
      FROM product_reviews r
      WHERE r.product_id = p.id
        AND r.tenant_id = ${sql.lit(this.tenantId)}
        AND r.status = 'approved'
    )`.as('review_count');
  }

  async create(
    dto: CreateProductDto,
    resolvedVariantAttrs: Map<string, ResolvedVariantAttribute[]>,
  ): Promise<number> {
    const slug = dto.slug?.trim() || generateSlug(dto.name);

    return await this.db.transaction().execute(async (trx) => {
      const product = await trx
        .insertInto('products')
        .values({
          tenant_id: this.tenantId,
          name: dto.name,
          slug,
          description: dto.description ?? null,
          category_id: dto.categoryId,
          brand_id: dto.brandId,
          is_active: dto.isActive ?? true,
          show_mrp: dto.showMrp ?? false,
          deleted_at: null,
        })
        .returning('id')
        .executeTakeFirstOrThrow();

      const productId = product.id;

      await this.replaceProductAttributes(trx, productId, dto.attributes ?? []);
      await this.replaceImages(trx, productId, dto.images ?? []);

      for (let i = 0; i < (dto.variants ?? []).length; i++) {
        const variant = dto.variants[i];
        const key = `new:${i}`;
        await this.insertVariant(
          trx,
          productId,
          slug,
          variant,
          resolvedVariantAttrs.get(key) ?? [],
        );
      }

      return productId;
    });
  }

  async update(
    id: number,
    dto: UpdateProductDto,
    resolvedVariantAttrs: Map<string, ResolvedVariantAttribute[]>,
  ): Promise<void> {
    const existing = await this.findProductRow(id);
    if (!existing) return;

    const slug = dto.slug?.trim() || (dto.name ? generateSlug(dto.name) : existing.slug!);
    const name = dto.name ?? existing.name;

    await this.db.transaction().execute(async (trx) => {
      await applyNotDeleted(
        trx
          .updateTable('products')
          .set({
            name: dto.name ?? existing.name,
            slug: dto.slug !== undefined ? dto.slug : existing.slug,
            description: dto.description !== undefined ? dto.description : existing.description,
            category_id: dto.categoryId ?? existing.category_id,
            brand_id: dto.brandId ?? existing.brand_id,
            is_active: dto.isActive ?? existing.is_active,
            show_mrp: dto.showMrp ?? existing.show_mrp,
            updated_at: new Date(),
          })
          .where('id', '=', id)
          .where('tenant_id', '=', this.tenantId),
      ).execute();

      if (dto.attributes !== undefined) {
        await trx
          .deleteFrom('product_attributes')
          .where('product_id', '=', id)
          .where('tenant_id', '=', this.tenantId)
          .execute();
        await this.replaceProductAttributes(trx, id, dto.attributes);
      }

      if (dto.images !== undefined) {
        await trx.deleteFrom('product_images').where('product_id', '=', id).execute();
        await this.replaceImages(trx, id, dto.images);
      }

      if (dto.variants !== undefined) {
        await this.syncVariants(trx, id, slug ?? generateSlug(name), dto.variants, resolvedVariantAttrs);
      }
    });
  }

  async archive(id: number): Promise<number | null> {
    return this.db.transaction().execute(async (trx) => {
      const row = await applyNotDeleted(
        trx
          .updateTable('products')
          .set({ deleted_at: new Date(), is_active: false, updated_at: new Date() })
          .where('id', '=', id)
          .where('tenant_id', '=', this.tenantId),
      )
        .returning('id')
        .executeTakeFirst();

      if (!row?.id) return null;

      const variantRows = await trx
        .selectFrom('product_variants')
        .select('id')
        .where('product_id', '=', id)
        .where('tenant_id', '=', this.tenantId)
        .execute();
      const variantIds = variantRows.map((v) => v.id);

      await trx
        .deleteFrom('campaign_targets')
        .where('tenant_id', '=', this.tenantId)
        .where('target_type', '=', 'product')
        .where('target_id', '=', id)
        .execute();

      if (variantIds.length) {
        await trx
          .deleteFrom('campaign_targets')
          .where('tenant_id', '=', this.tenantId)
          .where('target_type', '=', 'variant')
          .where('target_id', 'in', variantIds)
          .execute();
      }

      return row.id;
    });
  }

  /** @deprecated Use archive() */
  async softDelete(id: number): Promise<number | null> {
    return this.archive(id);
  }

  async restore(id: number): Promise<boolean> {
    const row = await this.db
      .updateTable('products')
      .set({ deleted_at: null, is_active: true, updated_at: new Date() })
      .where('id', '=', id)
      .where('tenant_id', '=', this.tenantId)
      .where('deleted_at', 'is not', null)
      .returning('id')
      .executeTakeFirst();
    return !!row;
  }

  async findProductRow(id: number) {
    return applyNotDeleted(
      this.db
        .selectFrom('products')
        .selectAll()
        .where('id', '=', id)
        .where('tenant_id', '=', this.tenantId),
    ).executeTakeFirst();
  }

  async findDetailById(id: number, options?: { includeArchived?: boolean }) {
    let productQuery = this.db
      .selectFrom('products as p')
      .leftJoin('categories as c', 'c.id', 'p.category_id')
      .leftJoin('brands as b', 'b.id', 'p.brand_id')
      .select([
        'p.id',
        'p.name',
        'p.slug',
        'p.description',
        'p.category_id',
        'c.name as category_name',
        'c.slug as category_slug',
        'p.brand_id',
        'b.name as brand_name',
        'b.slug as brand_slug',
        'p.is_active',
        'p.deleted_at',
        'p.show_mrp',
        'p.created_at',
      ])
      .where('p.id', '=', id)
      .where('p.tenant_id', '=', this.tenantId);

    const product = options?.includeArchived
      ? await productQuery.executeTakeFirst()
      : await applyNotDeleted(productQuery, 'p').executeTakeFirst();

    if (!product) return null;

    const variants = await this.db
      .selectFrom('product_variants')
      .selectAll()
      .where('product_id', '=', id)
      .where('tenant_id', '=', this.tenantId)
      .orderBy('created_at', 'asc')
      .execute();

    const variantIds = variants.map((v) => v.id);
    const variantAttrs = await this.loadVariantAttributes(variantIds);

    const productAttributes = await this.db
      .selectFrom('product_attributes as pa')
      .innerJoin('attribute_types as at', 'at.id', 'pa.attribute_type_id')
      .leftJoin('attribute_values as av', 'av.id', 'pa.attribute_value_id')
      .select([
        'pa.attribute_type_id',
        'at.name as attribute_name',
        'pa.value_string',
        'pa.value_number',
        'pa.value_boolean',
        'pa.value_text',
        'pa.attribute_value_id',
        'av.display_name as attribute_value',
      ])
      .where('pa.product_id', '=', id)
      .where('pa.tenant_id', '=', this.tenantId)
      .execute();

    const images = await this.db
      .selectFrom('product_images')
      .selectAll()
      .where('product_id', '=', id)
      .orderBy('display_order', 'asc')
      .orderBy('is_primary', 'desc')
      .execute();

    return {
      product,
      variants,
      extras: {
        productAttributes,
        images,
        variantAttrs,
      },
    };
  }

  async findFacetIds(
    context: ProductListExecutionContext,
    campaignScope?: {
      targetType: string;
      categoryIds: number[];
      brandIds: number[];
      productIds: number[];
      variantIds: number[];
    },
  ): Promise<ProductListFacetsDto> {
    const categoryContext = excludeFacetFilters(context, ['categoryId']);
    let categoryQuery = applyProductListFilters(this.buildListBaseQuery(), categoryContext);
    if (campaignScope) {
      categoryQuery = this.applyCampaignScope(categoryQuery, campaignScope);
    }

    const categoryRows = await categoryQuery
      .select('p.category_id')
      .distinct()
      .where('p.category_id', 'is not', null)
      .execute();

    const brandContext = excludeFacetFilters(context, ['brandId']);
    let brandQuery = applyProductListFilters(this.buildListBaseQuery(), brandContext);
    if (campaignScope) {
      brandQuery = this.applyCampaignScope(brandQuery, campaignScope);
    }

    const brandRows = await brandQuery
      .select('p.brand_id')
      .distinct()
      .where('p.brand_id', 'is not', null)
      .execute();

    return {
      categoryIds: categoryRows
        .map((row) => row.category_id)
        .filter((id): id is number => id != null),
      brandIds: brandRows
        .map((row) => row.brand_id)
        .filter((id): id is number => id != null),
    };
  }

  async search(context: ProductListExecutionContext) {
    const { parsedQuery } = context;

    const filtered = applyProductListFilters(this.buildListBaseQuery(), context);

    const countRow = await filtered
      .select((eb) => eb.fn.count<number>('p.id').distinct().as('total'))
      .executeTakeFirst();
    const total = Number(countRow?.total ?? 0);

    const rows = await applyProductListOrderBy(filtered, context)
      .select([
        'p.id',
        'p.name',
        'p.slug',
        'p.category_id',
        'c.name as category_name',
        'c.slug as category_slug',
        'p.brand_id',
        'b.name as brand_name',
        'b.slug as brand_slug',
        'p.is_active',
        'p.deleted_at',
        'p.show_mrp',
        'img.image_url as primary_image_url',
        sql<number>`(
          SELECT COUNT(*)::int FROM product_variants pv
          WHERE pv.product_id = p.id AND pv.tenant_id = ${sql.lit(this.tenantId)}
        )`.as('variant_count'),
        this.productReviewAverageSelect(),
        this.productReviewCountSelect(),
      ])
      .limit(parsedQuery.pageSize)
      .offset(context.offset)
      .execute();

    const productIds = rows.map((r) => r.id);
    const variants =
      productIds.length === 0
        ? []
        : await this.db
            .selectFrom('product_variants')
            .select(['id', 'product_id', 'sku', 'selling_price', 'discount_percent', 'stock_quantity', 'is_active'])
            .where('product_id', 'in', productIds)
            .where('tenant_id', '=', this.tenantId)
            .execute();

    return {
      rows,
      variants,
      pagination: buildPaginationMeta(parsedQuery.page, parsedQuery.pageSize, total),
    };
  }

  async searchForCampaign(
    context: ProductListExecutionContext,
    scope: {
      targetType: string;
      categoryIds: number[];
      brandIds: number[];
      productIds: number[];
      variantIds: number[];
    },
  ) {
    const { parsedQuery } = context;

    let filtered = applyProductListFilters(this.buildListBaseQuery(), context);
    filtered = this.applyCampaignScope(filtered, scope);

    const countRow = await filtered
      .select((eb) => eb.fn.count<number>('p.id').distinct().as('total'))
      .executeTakeFirst();
    const total = Number(countRow?.total ?? 0);

    const rows = await applyProductListOrderBy(filtered, context)
      .select([
        'p.id',
        'p.name',
        'p.slug',
        'p.category_id',
        'c.name as category_name',
        'c.slug as category_slug',
        'p.brand_id',
        'b.name as brand_name',
        'b.slug as brand_slug',
        'p.is_active',
        'p.deleted_at',
        'p.show_mrp',
        'img.image_url as primary_image_url',
        sql<number>`(
          SELECT COUNT(*)::int FROM product_variants pv
          WHERE pv.product_id = p.id AND pv.tenant_id = ${sql.lit(this.tenantId)}
        )`.as('variant_count'),
        this.productReviewAverageSelect(),
        this.productReviewCountSelect(),
      ])
      .limit(parsedQuery.pageSize)
      .offset(context.offset)
      .execute();

    const productIds = rows.map((r) => r.id);
    const variants =
      productIds.length === 0
        ? []
        : await this.db
            .selectFrom('product_variants')
            .select(['id', 'product_id', 'sku', 'selling_price', 'discount_percent', 'stock_quantity', 'is_active'])
            .where('product_id', 'in', productIds)
            .where('tenant_id', '=', this.tenantId)
            .execute();

    return {
      rows,
      variants,
      pagination: buildPaginationMeta(parsedQuery.page, parsedQuery.pageSize, total),
    };
  }

  private applyCampaignScope<T extends { where: (...args: unknown[]) => T }>(
    query: T,
    scope: {
      targetType: string;
      categoryIds: number[];
      brandIds: number[];
      productIds: number[];
      variantIds: number[];
    },
  ): T {
    switch (scope.targetType) {
      case 'store':
        return query;
      case 'categories':
        if (!scope.categoryIds.length) {
          return query.where('p.id', '=', -1) as T;
        }
        return query.where('p.category_id', 'in', scope.categoryIds) as T;
      case 'brands':
        if (!scope.brandIds.length) {
          return query.where('p.id', '=', -1) as T;
        }
        return query.where('p.brand_id', 'in', scope.brandIds) as T;
      case 'products':
        if (!scope.productIds.length) {
          return query.where('p.id', '=', -1) as T;
        }
        return query.where('p.id', 'in', scope.productIds) as T;
      case 'variants':
        if (!scope.variantIds.length) {
          return query.where('p.id', '=', -1) as T;
        }
        return query.where((eb: any) =>
          eb.exists(
            eb
              .selectFrom('product_variants as pv')
              .select('pv.id')
              .whereRef('pv.product_id', '=', 'p.id')
              .where('pv.tenant_id', '=', this.tenantId)
              .where('pv.id', 'in', scope.variantIds),
          ),
        ) as T;
      default:
        return query.where('p.id', '=', -1) as T;
    }
  }

  private buildListBaseQuery() {
    return this.db
      .selectFrom('products as p')
      .leftJoin('categories as c', 'c.id', 'p.category_id')
      .leftJoin('brands as b', 'b.id', 'p.brand_id')
      .leftJoin('product_images as img', (join) =>
        join
          .onRef('img.product_id', '=', 'p.id')
          .on('img.is_primary', '=', true),
      )
      .where('p.tenant_id', '=', this.tenantId);
  }

  async getSlugAndName(productId: number) {
    const row = await applyNotDeleted(
      this.db
        .selectFrom('products as p')
        .leftJoin('brands as b', 'b.id', 'p.brand_id')
        .select(['p.slug', 'p.name', 'b.slug as brand_slug'])
        .where('p.id', '=', productId)
        .where('p.tenant_id', '=', this.tenantId),
    ).executeTakeFirst();
    if (!row) return null;
    return {
      slug: row.slug ?? generateSlug(row.name),
      name: row.name,
      brand_slug: row.brand_slug ?? null,
    };
  }

  // ==================== PRIVATE ====================

  private discountPercentForWrite(discountPercent?: number | null): string | null {
    if (!this.hasFeature('discounts')) {
      return null;
    }
    return discountPercent != null ? String(discountPercent) : null;
  }

  private async replaceProductAttributes(
    trx: Kysely<DB>,
    productId: number,
    attrs: ProductAttributeDto[],
  ) {
    for (const a of attrs) {
      if (!a.attributeTypeId || a.attributeTypeId <= 0) continue;
      await trx
        .insertInto('product_attributes')
        .values({
          tenant_id: this.tenantId,
          product_id: productId,
          attribute_type_id: a.attributeTypeId,
          attribute_value_id: a.attributeValueId ?? null,
          value_string: a.valueString ?? a.value ?? null,
          value_number: a.valueNumber != null ? String(a.valueNumber) : null,
          value_boolean: a.valueBoolean ?? null,
          value_text: a.valueText ?? null,
        })
        .execute();
    }
  }

  private async replaceImages(trx: Kysely<DB>, productId: number, images: ProductImageDto[]) {
    for (const img of images) {
      await trx
        .insertInto('product_images')
        .values({
          product_id: productId,
          image_url: img.imageUrl,
          alt_text: img.altText ?? null,
          is_primary: img.isPrimary ?? false,
          display_order: img.displayOrder ?? null,
        })
        .execute();
    }
  }

  private async insertVariant(
    trx: Kysely<DB>,
    productId: number,
    productSlug: string,
    variant: CreateVariantDto,
    resolvedAttrs: ResolvedVariantAttribute[],
  ) {
    const sku = buildVariantSku(productSlug, resolvedAttrs);

    const inserted = await trx
      .insertInto('product_variants')
      .values({
        tenant_id: this.tenantId,
        product_id: productId,
        sku,
        selling_price: String(variant.price),
        trade_price: variant.tradePrice != null ? String(variant.tradePrice) : null,
        discount_percent: this.discountPercentForWrite(variant.discountPercent),
        stock_quantity: variant.stockQuantity ?? 0,
        is_active: variant.isActive ?? true,
      })
      .returning('id')
      .executeTakeFirstOrThrow();

    await this.replaceVariantAttributes(trx, productId, inserted.id, resolvedAttrs);
  }

  private async syncVariants(
    trx: Kysely<DB>,
    productId: number,
    productSlug: string,
    variants: CreateVariantDto[],
    resolvedMap: Map<string, ResolvedVariantAttribute[]>,
  ) {
    const existing = await trx
      .selectFrom('product_variants')
      .select('id')
      .where('product_id', '=', productId)
      .where('tenant_id', '=', this.tenantId)
      .execute();

    const keepIds = new Set(
      variants.filter((v) => v.id && v.id > 0).map((v) => v.id!),
    );

    for (const row of existing) {
      if (!keepIds.has(row.id)) {
        await trx
          .deleteFrom('product_variants')
          .where('id', '=', row.id)
          .where('tenant_id', '=', this.tenantId)
          .execute();
      }
    }

    for (let i = 0; i < variants.length; i++) {
      const v = variants[i];
      const resolved =
        v.id && v.id > 0
          ? resolvedMap.get(`id:${v.id}`) ?? []
          : resolvedMap.get(`new:${i}`) ?? [];

      const sku = buildVariantSku(productSlug, resolved);

      if (v.id && v.id > 0) {
        const updated = await trx
          .updateTable('product_variants')
          .set({
            sku,
            selling_price: String(v.price),
            trade_price: v.tradePrice != null ? String(v.tradePrice) : null,
            discount_percent: v.discountPercent !== undefined
              ? this.discountPercentForWrite(v.discountPercent)
              : undefined,
            stock_quantity: v.stockQuantity,
            is_active: v.isActive,
          })
          .where('id', '=', v.id)
          .where('product_id', '=', productId)
          .where('tenant_id', '=', this.tenantId)
          .returning('id')
          .executeTakeFirst();

        if (!updated) {
          throw new BadRequestException(
            `Variant ${v.id} not found on product ${productId}`,
          );
        }
        await this.replaceVariantAttributes(trx, productId, v.id, resolved);
      } else {
        await this.insertVariant(trx, productId, productSlug, v, resolved);
      }
    }
  }

  private async replaceVariantAttributes(
    trx: Kysely<DB>,
    productId: number,
    variantId: number,
    attrs: ResolvedVariantAttribute[],
  ) {
    await trx
      .deleteFrom('product_variant_attribute_values')
      .where('variant_id', '=', variantId)
      .execute();

    for (const a of attrs) {
      await trx
        .insertInto('product_variant_attribute_values')
        .values({
          product_id: productId,
          variant_id: variantId,
          attribute_type_id: a.attributeTypeId,
          attribute_value_id: a.attributeValueId,
        })
        .execute();
    }
  }

  private async loadVariantAttributes(variantIds: number[]) {
    const map: Record<number, any[]> = {};
    if (variantIds.length === 0) return map;

    const rows = await this.db
      .selectFrom('product_variant_attribute_values as pvav')
      .innerJoin('attribute_types as at', 'at.id', 'pvav.attribute_type_id')
      .leftJoin('attribute_values as av', 'av.id', 'pvav.attribute_value_id')
      .select([
        'pvav.variant_id',
        'pvav.attribute_type_id',
        'at.name as attribute_type_name',
        'pvav.attribute_value_id',
        'av.display_name as attribute_value_display',
        'pvav.value_string',
        'pvav.value_text',
      ])
      .where('pvav.variant_id', 'in', variantIds)
      .execute();

    for (const r of rows) {
      if (!map[r.variant_id]) map[r.variant_id] = [];
      map[r.variant_id].push(r);
    }
    return map;
  }
}
