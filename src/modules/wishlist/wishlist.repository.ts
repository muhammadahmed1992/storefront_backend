import { Inject, Injectable } from '@nestjs/common';
import { Kysely, sql } from 'kysely';
import { DB } from '@DataAccess/database.types';
import { DATABASE_CONNECTION } from '@DataAccess/database.constants';
import { BaseRepository } from '@DataAccess/base.repository';

export interface WishlistItemWithProduct {
  id: number;
  product_id: number;
  variant_id: number | null;
  created_at: Date | null;
  product_name: string;
  product_slug: string | null;
  product_image: string | null;
  brand_name: string | null;
  category_name: string | null;
  category_slug: string | null;
  variant_sku: string | null;
  selling_price: string | null;
  compare_price: string | null;
  discount_percent: number | null;
  stock_quantity: number | null;
  average_rating: number | null;
  is_active: boolean | null;
}

@Injectable()
export class WishlistRepository extends BaseRepository {
  constructor(@Inject(DATABASE_CONNECTION) db: Kysely<DB>) {
    super(db);
  }

  async isProductWishlistable(productId: number): Promise<boolean> {
    const product = await this.db
      .selectFrom('products')
      .select(['id', 'is_active', 'deleted_at'])
      .where('tenant_id', '=', this.tenantId)
      .where('id', '=', productId)
      .executeTakeFirst();

    return !!product && product.deleted_at == null && product.is_active === true;
  }

  private buildListQuery(userId: number, activeOnly: boolean) {
    let query = this.db
      .selectFrom('wishlists as w')
      .innerJoin('products as p', 'p.id', 'w.product_id')
      .leftJoin('product_variants as pv', 'pv.id', 'w.variant_id')
      .leftJoin('brands as b', 'b.id', 'p.brand_id')
      .leftJoin('categories as c', 'c.id', 'p.category_id')
      .leftJoin('product_images as pi', (join) =>
        join
          .onRef('pi.product_id', '=', 'p.id')
          .on('pi.is_primary', '=', true),
      )
      .where('w.tenant_id', '=', this.tenantId)
      .where('w.user_id', '=', userId)
      .where('p.deleted_at', 'is', null);

    if (activeOnly) {
      query = query.where('p.is_active', '=', true);
    }

    return query;
  }

  async findByUser(
    userId: number,
    page = 1,
    limit = 20,
  ): Promise<{ items: WishlistItemWithProduct[]; total: number }> {
    const offset = (page - 1) * limit;
    const baseQuery = this.buildListQuery(userId, true);

    const defaultVariantPrice = sql<string | null>`(
      SELECT dv.selling_price::text
      FROM product_variants dv
      WHERE dv.product_id = p.id AND dv.is_active = true
      ORDER BY dv.selling_price ASC
      LIMIT 1
    )`;

    const defaultVariantCompare = sql<string | null>`(
      SELECT dv.trade_price::text
      FROM product_variants dv
      WHERE dv.product_id = p.id AND dv.is_active = true
      ORDER BY dv.selling_price ASC
      LIMIT 1
    )`;

    const defaultVariantStock = sql<number | null>`(
      SELECT dv.stock_quantity
      FROM product_variants dv
      WHERE dv.product_id = p.id AND dv.is_active = true
      ORDER BY dv.selling_price ASC
      LIMIT 1
    )`;

    const defaultVariantDiscount = sql<number | null>`(
      SELECT dv.discount_percent
      FROM product_variants dv
      WHERE dv.product_id = p.id AND dv.is_active = true
      ORDER BY dv.selling_price ASC
      LIMIT 1
    )`;

    const averageRating = sql<number | null>`(
      SELECT COALESCE(AVG(r.rating)::numeric(3,2), 0)
      FROM product_reviews r
      WHERE r.product_id = p.id
        AND r.tenant_id = w.tenant_id
        AND r.status = 'approved'
    )`;

    const [items, countResult] = await Promise.all([
      baseQuery
        .select([
          'w.id',
          'w.product_id',
          'w.variant_id',
          'w.created_at',
          'p.name as product_name',
          'p.slug as product_slug',
          'pi.image_url as product_image',
          'b.name as brand_name',
          'c.name as category_name',
          'c.slug as category_slug',
          'pv.sku as variant_sku',
          sql<string>`COALESCE(pv.selling_price::text, ${defaultVariantPrice})`.as(
            'selling_price',
          ),
          sql<string>`COALESCE(pv.trade_price::text, ${defaultVariantCompare})`.as(
            'compare_price',
          ),
          sql<number>`COALESCE(pv.discount_percent, ${defaultVariantDiscount})`.as(
            'discount_percent',
          ),
          sql<number>`COALESCE(pv.stock_quantity, ${defaultVariantStock})`.as(
            'stock_quantity',
          ),
          averageRating.as('average_rating'),
          'p.is_active',
        ])
        .orderBy('w.created_at', 'desc')
        .limit(limit)
        .offset(offset)
        .execute(),
      baseQuery
        .select(sql<number>`count(*)::int`.as('count'))
        .executeTakeFirst(),
    ]);

    return {
      items: items as WishlistItemWithProduct[],
      total: countResult?.count ?? 0,
    };
  }

  async findProductIds(userId: number): Promise<number[]> {
    const rows = await this.buildListQuery(userId, true)
      .select('w.product_id')
      .execute();
    return rows.map((r) => r.product_id);
  }

  async isInWishlist(userId: number, productId: number): Promise<boolean> {
    const result = await this.db
      .selectFrom('wishlists')
      .select('id')
      .where('tenant_id', '=', this.tenantId)
      .where('user_id', '=', userId)
      .where('product_id', '=', productId)
      .executeTakeFirst();
    return !!result;
  }

  async add(userId: number, productId: number, variantId?: number | null): Promise<{ id: number; created: boolean }> {
    const existing = await this.db
      .selectFrom('wishlists')
      .select('id')
      .where('tenant_id', '=', this.tenantId)
      .where('user_id', '=', userId)
      .where('product_id', '=', productId)
      .executeTakeFirst();

    if (existing) {
      return { id: existing.id, created: false };
    }

    const result = await this.db
      .insertInto('wishlists')
      .values({
        tenant_id: this.tenantId,
        user_id: userId,
        product_id: productId,
        variant_id: variantId ?? null,
      })
      .returning('id')
      .executeTakeFirstOrThrow();

    return { id: result.id, created: true };
  }

  async remove(userId: number, productId: number): Promise<boolean> {
    const result = await this.db
      .deleteFrom('wishlists')
      .where('tenant_id', '=', this.tenantId)
      .where('user_id', '=', userId)
      .where('product_id', '=', productId)
      .execute();
    return (result[0]?.numDeletedRows ?? 0) > 0;
  }

  async toggle(userId: number, productId: number, variantId?: number | null): Promise<{ inWishlist: boolean }> {
    const exists = await this.isInWishlist(userId, productId);
    if (exists) {
      await this.remove(userId, productId);
      return { inWishlist: false };
    }

    await this.add(userId, productId, variantId);
    return { inWishlist: true };
  }

  async count(userId: number): Promise<number> {
    const result = await this.buildListQuery(userId, true)
      .select(sql<number>`count(*)::int`.as('count'))
      .executeTakeFirst();
    return result?.count ?? 0;
  }
}
