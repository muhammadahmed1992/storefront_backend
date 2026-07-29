import { Injectable } from '@nestjs/common';
import { Kysely, sql } from 'kysely';
import { DB } from '@DataAccess/database.types';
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
  variant_sku: string | null;
  selling_price: string | null;
  trade_price: string | null;
  stock_quantity: number | null;
  is_active: boolean | null;
}

@Injectable()
export class WishlistRepository extends BaseRepository {
  constructor(db: Kysely<DB>) {
    super(db);
  }

  async findByUser(userId: number, page = 1, limit = 20): Promise<{ items: WishlistItemWithProduct[]; total: number }> {
    const offset = (page - 1) * limit;

    const baseQuery = this.db
      .selectFrom('wishlists as w')
      .innerJoin('products as p', 'p.id', 'w.product_id')
      .leftJoin('product_variants as pv', 'pv.id', 'w.variant_id')
      .leftJoin('brands as b', 'b.id', 'p.brand_id')
      .leftJoin('categories as c', 'c.id', 'p.category_id')
      .leftJoin('product_images as pi', (join) =>
        join
          .onRef('pi.product_id', '=', 'p.id')
          .on('pi.is_primary', '=', true)
      )
      .where('w.tenant_id', '=', this.tenantId)
      .where('w.user_id', '=', userId)
      .where('p.deleted_at', 'is', null);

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
          'pv.sku as variant_sku',
          'pv.selling_price',
          'pv.trade_price',
          'pv.stock_quantity',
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
    const rows = await this.db
      .selectFrom('wishlists')
      .select('product_id')
      .where('tenant_id', '=', this.tenantId)
      .where('user_id', '=', userId)
      .execute();
    return rows.map((r) => r.product_id);
  }

  async isInWishlist(userId: number, productId: number, variantId?: number | null): Promise<boolean> {
    let query = this.db
      .selectFrom('wishlists')
      .select('id')
      .where('tenant_id', '=', this.tenantId)
      .where('user_id', '=', userId)
      .where('product_id', '=', productId);

    if (variantId) {
      query = query.where('variant_id', '=', variantId);
    }

    const result = await query.executeTakeFirst();
    return !!result;
  }

  async add(userId: number, productId: number, variantId?: number | null): Promise<{ id: number }> {
    const result = await this.db
      .insertInto('wishlists')
      .values({
        tenant_id: this.tenantId,
        user_id: userId,
        product_id: productId,
        variant_id: variantId ?? null,
      })
      .onConflict((oc) =>
        oc.columns(['tenant_id', 'user_id', 'product_id', 'variant_id']).doNothing()
      )
      .returning('id')
      .executeTakeFirst();

    if (!result) {
      // Already exists, fetch the existing ID
      const existing = await this.db
        .selectFrom('wishlists')
        .select('id')
        .where('tenant_id', '=', this.tenantId)
        .where('user_id', '=', userId)
        .where('product_id', '=', productId)
        .where('variant_id', variantId ? '=' : 'is', variantId ?? null)
        .executeTakeFirst();
      return { id: existing?.id ?? 0 };
    }

    return { id: result.id };
  }

  async remove(userId: number, productId: number, variantId?: number | null): Promise<boolean> {
    let query = this.db
      .deleteFrom('wishlists')
      .where('tenant_id', '=', this.tenantId)
      .where('user_id', '=', userId)
      .where('product_id', '=', productId);

    if (variantId) {
      query = query.where('variant_id', '=', variantId);
    } else {
      query = query.where('variant_id', 'is', null);
    }

    const result = await query.execute();
    return (result[0]?.numDeletedRows ?? 0) > 0;
  }

  async removeById(userId: number, wishlistId: number): Promise<boolean> {
    const result = await this.db
      .deleteFrom('wishlists')
      .where('tenant_id', '=', this.tenantId)
      .where('user_id', '=', userId)
      .where('id', '=', wishlistId)
      .execute();
    return (result[0]?.numDeletedRows ?? 0) > 0;
  }

  async toggle(userId: number, productId: number, variantId?: number | null): Promise<{ inWishlist: boolean }> {
    const exists = await this.isInWishlist(userId, productId, variantId);
    if (exists) {
      await this.remove(userId, productId, variantId);
      return { inWishlist: false };
    } else {
      await this.add(userId, productId, variantId);
      return { inWishlist: true };
    }
  }

  async count(userId: number): Promise<number> {
    const result = await this.db
      .selectFrom('wishlists')
      .select(sql<number>`count(*)::int`.as('count'))
      .where('tenant_id', '=', this.tenantId)
      .where('user_id', '=', userId)
      .executeTakeFirst();
    return result?.count ?? 0;
  }

  async clear(userId: number): Promise<number> {
    const result = await this.db
      .deleteFrom('wishlists')
      .where('tenant_id', '=', this.tenantId)
      .where('user_id', '=', userId)
      .execute();
    return Number(result[0]?.numDeletedRows ?? 0);
  }
}
