import { Kysely, sql } from 'kysely';
import {
  columnsExist,
  safeCreateIndex,
  tableExists,
} from './migration-utils';

/**
 * =========================================================
 * MIGRATION UP (NO TRANSACTION NEEDED)
 * =========================================================
 */

export async function up(db: Kysely<any>): Promise<void> {
  // Ensure legacy users are tenant-scoped before adding indexes.
  if (await tableExists(db, 'users') && !(await columnsExist(db, 'users', ['tenant_id']))) {
    await sql`
      ALTER TABLE users
      ADD COLUMN IF NOT EXISTS tenant_id integer REFERENCES tenants(id) ON DELETE CASCADE
    `.execute(db);

    await sql`
      UPDATE users
      SET tenant_id = 1
      WHERE tenant_id IS NULL
    `.execute(db);
  }

  // PRODUCTS
  await safeCreateIndex(db, 'idx_products_tenant_category', 'products', [
    'tenant_id',
    'category_id',
  ]);

  await safeCreateIndex(db, 'idx_products_tenant_brand', 'products', [
    'tenant_id',
    'brand_id',
  ]);

  await safeCreateIndex(db, 'idx_products_tenant_active', 'products', [
    'tenant_id',
    'is_active',
  ]);

  // ORDERS
  await safeCreateIndex(db, 'idx_orders_tenant_user', 'orders', [
    'tenant_id',
    'user_id',
  ]);

  await safeCreateIndex(db, 'idx_orders_tenant_status', 'orders', [
    'tenant_id',
    'status_id',
  ]);

  await safeCreateIndex(db, 'idx_orders_tenant_created', 'orders', [
    'tenant_id',
    'created_at',
  ]);

  // CART ITEMS
  await safeCreateIndex(db, 'idx_cart_items_tenant_user', 'cart_items', [
    'tenant_id',
    'user_id',
  ]);

  // USERS
  await safeCreateIndex(db, 'idx_users_tenant_active', 'users', [
    'tenant_id',
    'is_active',
  ]);

  // PRODUCT VARIANTS
  await safeCreateIndex(db, 'idx_variants_tenant_product', 'product_variants', [
    'tenant_id',
    'product_id',
  ]);

  // CATEGORIES
  await safeCreateIndex(db, 'idx_categories_tenant_parent', 'categories', [
    'tenant_id',
    'parent_id',
  ]);

  await safeCreateIndex(db, 'idx_categories_tenant_active', 'categories', [
    'tenant_id',
    'is_active',
  ]);
}

/**
 * =========================================================
 * DOWN (SAFE)
 * =========================================================
 */

export async function down(db: Kysely<any>): Promise<void> {
  await db.schema.dropIndex('idx_categories_tenant_active').ifExists().execute();
  await db.schema.dropIndex('idx_categories_tenant_parent').ifExists().execute();
  await db.schema.dropIndex('idx_variants_tenant_product').ifExists().execute();
  await db.schema.dropIndex('idx_users_tenant_active').ifExists().execute();
  await db.schema.dropIndex('idx_cart_items_tenant_user').ifExists().execute();
  await db.schema.dropIndex('idx_orders_tenant_created').ifExists().execute();
  await db.schema.dropIndex('idx_orders_tenant_status').ifExists().execute();
  await db.schema.dropIndex('idx_orders_tenant_user').ifExists().execute();
  await db.schema.dropIndex('idx_products_tenant_active').ifExists().execute();
  await db.schema.dropIndex('idx_products_tenant_brand').ifExists().execute();
  await db.schema.dropIndex('idx_products_tenant_category').ifExists().execute();
}