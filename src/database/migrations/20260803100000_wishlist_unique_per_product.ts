import { Kysely } from 'kysely';

/**
 * Enforce one wishlist row per user/product per tenant.
 * The previous unique index included variant_id, which allowed duplicate NULLs in PostgreSQL.
 */
export async function up(db: Kysely<any>): Promise<void> {
  await db.schema.dropIndex('idx_wishlists_unique').ifExists().execute();

  await db.schema
    .createIndex('idx_wishlists_unique_user_product')
    .on('wishlists')
    .columns(['tenant_id', 'user_id', 'product_id'])
    .unique()
    .execute();
}

export async function down(db: Kysely<any>): Promise<void> {
  await db.schema.dropIndex('idx_wishlists_unique_user_product').ifExists().execute();

  await db.schema
    .createIndex('idx_wishlists_unique')
    .on('wishlists')
    .columns(['tenant_id', 'user_id', 'product_id', 'variant_id'])
    .unique()
    .execute();
}
