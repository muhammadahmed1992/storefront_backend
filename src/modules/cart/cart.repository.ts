import { Inject, Injectable } from '@nestjs/common';
import { Kysely } from 'kysely';
import { DB } from '@DataAccess/database.types';
import { DATABASE_CONNECTION } from '@DataAccess/database.constants';
import { BaseRepository } from '@DataAccess/base.repository';

export interface CartItemRow {
  id: number;
  product_id: number;
  variant_id: number;
  quantity: number;
  product_name: string;
  product_slug: string | null;
  brand_slug: string | null;
  variant_sku: string;
  product_image: string | null;
}

@Injectable()
export class CartRepository extends BaseRepository {
  constructor(@Inject(DATABASE_CONNECTION) db: Kysely<DB>) {
    super(db);
  }

  private listQuery(userId: number) {
    return this.db
      .selectFrom('cart_items as ci')
      .innerJoin('products as p', 'p.id', 'ci.product_id')
      .innerJoin('product_variants as pv', 'pv.id', 'ci.variant_id')
      .leftJoin('brands as b', 'b.id', 'p.brand_id')
      .leftJoin('product_images as pi', (join) =>
        join
          .onRef('pi.product_id', '=', 'p.id')
          .on('pi.is_primary', '=', true),
      )
      .where('ci.tenant_id', '=', this.tenantId)
      .where('ci.user_id', '=', userId)
      .where('p.deleted_at', 'is', null)
      .where('p.is_active', '=', true)
      .where('pv.is_active', '=', true);
  }

  async findByUser(userId: number): Promise<CartItemRow[]> {
    const rows = await this.listQuery(userId)
      .select([
        'ci.id',
        'ci.product_id',
        'ci.variant_id',
        'ci.quantity',
        'p.name as product_name',
        'p.slug as product_slug',
        'b.slug as brand_slug',
        'pv.sku as variant_sku',
        'pi.image_url as product_image',
      ])
      .orderBy('ci.added_at', 'asc')
      .execute();

    return rows.filter(
      (row): row is typeof row & { variant_id: number } =>
        row.variant_id != null,
    ) as CartItemRow[];
  }

  async findByIdForUser(
    cartItemId: number,
    userId: number,
  ): Promise<CartItemRow | null> {
    const row = await this.listQuery(userId)
      .select([
        'ci.id',
        'ci.product_id',
        'ci.variant_id',
        'ci.quantity',
        'p.name as product_name',
        'p.slug as product_slug',
        'b.slug as brand_slug',
        'pv.sku as variant_sku',
        'pi.image_url as product_image',
      ])
      .where('ci.id', '=', cartItemId)
      .executeTakeFirst();

    if (!row || row.variant_id == null) return null;
    return row as CartItemRow;
  }

  async findExistingItem(
    userId: number,
    productId: number,
    variantId: number,
  ) {
    return this.db
      .selectFrom('cart_items')
      .select(['id', 'quantity'])
      .where('tenant_id', '=', this.tenantId)
      .where('user_id', '=', userId)
      .where('product_id', '=', productId)
      .where('variant_id', '=', variantId)
      .executeTakeFirst();
  }

  async insertItem(
    userId: number,
    productId: number,
    variantId: number,
    quantity: number,
  ): Promise<number> {
    const result = await this.db
      .insertInto('cart_items')
      .values({
        tenant_id: this.tenantId,
        user_id: userId,
        product_id: productId,
        variant_id: variantId,
        quantity,
      })
      .returning('id')
      .executeTakeFirstOrThrow();

    return result.id;
  }

  async updateQuantity(
    cartItemId: number,
    userId: number,
    quantity: number,
  ): Promise<boolean> {
    const result = await this.db
      .updateTable('cart_items')
      .set({
        quantity,
        updated_at: new Date(),
      })
      .where('id', '=', cartItemId)
      .where('tenant_id', '=', this.tenantId)
      .where('user_id', '=', userId)
      .executeTakeFirst();

    return Number(result.numUpdatedRows ?? 0) > 0;
  }

  async deleteItem(cartItemId: number, userId: number): Promise<boolean> {
    const result = await this.db
      .deleteFrom('cart_items')
      .where('id', '=', cartItemId)
      .where('tenant_id', '=', this.tenantId)
      .where('user_id', '=', userId)
      .executeTakeFirst();

    return Number(result.numDeletedRows ?? 0) > 0;
  }

  async clearForUser(userId: number): Promise<number> {
    const result = await this.db
      .deleteFrom('cart_items')
      .where('tenant_id', '=', this.tenantId)
      .where('user_id', '=', userId)
      .executeTakeFirst();

    return Number(result.numDeletedRows ?? 0);
  }

  async isProductAvailable(productId: number): Promise<boolean> {
    const product = await this.db
      .selectFrom('products')
      .select(['id', 'is_active', 'deleted_at'])
      .where('tenant_id', '=', this.tenantId)
      .where('id', '=', productId)
      .executeTakeFirst();

    return !!product && product.deleted_at == null && product.is_active === true;
  }

  async resolveVariant(
    productId: number,
    variantId?: number,
  ): Promise<{ id: number; sku: string; is_active: boolean } | null> {
    if (variantId) {
      const variant = await this.db
        .selectFrom('product_variants')
        .select(['id', 'sku', 'is_active'])
        .where('tenant_id', '=', this.tenantId)
        .where('product_id', '=', productId)
        .where('id', '=', variantId)
        .executeTakeFirst();

      if (!variant) return null;
      return {
        id: variant.id,
        sku: variant.sku,
        is_active: variant.is_active ?? false,
      };
    }

    const variants = await this.db
      .selectFrom('product_variants')
      .select(['id', 'sku', 'is_active'])
      .where('tenant_id', '=', this.tenantId)
      .where('product_id', '=', productId)
      .where('is_active', '=', true)
      .execute();

    if (variants.length === 0) return null;
    if (variants.length > 1) return null;

    const only = variants[0];
    return {
      id: only.id,
      sku: only.sku,
      is_active: only.is_active ?? false,
    };
  }
}
