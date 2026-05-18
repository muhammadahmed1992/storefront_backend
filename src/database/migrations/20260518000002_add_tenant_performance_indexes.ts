import { Kysely } from 'kysely';

/**
 * Migration: Add performance indexes for tenant-scoped queries
 * 
 * This migration adds composite indexes to optimize common query patterns
 * in a multi-tenant environment where most queries filter by tenant_id.
 */
export async function up(db: Kysely<any>): Promise<void> {
  // Products: tenant_id + category_id (for category listings)
  await db.schema
    .createIndex('idx_products_tenant_category')
    .on('products')
    .columns(['tenant_id', 'category_id'])
    .execute();

  // Products: tenant_id + brand_id (for brand listings)
  await db.schema
    .createIndex('idx_products_tenant_brand')
    .on('products')
    .columns(['tenant_id', 'brand_id'])
    .execute();

  // Products: tenant_id + is_active (for active product queries)
  await db.schema
    .createIndex('idx_products_tenant_active')
    .on('products')
    .columns(['tenant_id', 'is_active'])
    .execute();

  // Orders: tenant_id + user_id (for user order history)
  await db.schema
    .createIndex('idx_orders_tenant_user')
    .on('orders')
    .columns(['tenant_id', 'user_id'])
    .execute();

  // Orders: tenant_id + status_id (for order management)
  await db.schema
    .createIndex('idx_orders_tenant_status')
    .on('orders')
    .columns(['tenant_id', 'status_id'])
    .execute();

  // Orders: tenant_id + created_at (for recent orders)
  await db.schema
    .createIndex('idx_orders_tenant_created')
    .on('orders')
    .columns(['tenant_id', 'created_at'])
    .execute();

  // Cart Items: tenant_id + user_id (for user cart retrieval)
  await db.schema
    .createIndex('idx_cart_items_tenant_user')
    .on('cart_items')
    .columns(['tenant_id', 'user_id'])
    .execute();

  // Users: tenant_id + is_active (for active user queries)
  await db.schema
    .createIndex('idx_users_tenant_active')
    .on('users')
    .columns(['tenant_id', 'is_active'])
    .execute();

  // Product Variants: tenant_id + product_id (for variant lookups)
  await db.schema
    .createIndex('idx_variants_tenant_product')
    .on('product_variants')
    .columns(['tenant_id', 'product_id'])
    .execute();

  // Categories: tenant_id + parent_id (for category hierarchy)
  await db.schema
    .createIndex('idx_categories_tenant_parent')
    .on('categories')
    .columns(['tenant_id', 'parent_id'])
    .execute();

  // Categories: tenant_id + is_active (for active categories)
  await db.schema
    .createIndex('idx_categories_tenant_active')
    .on('categories')
    .columns(['tenant_id', 'is_active'])
    .execute();
}

export async function down(db: Kysely<any>): Promise<void> {
  await db.schema.dropIndex('idx_categories_tenant_active').execute();
  await db.schema.dropIndex('idx_categories_tenant_parent').execute();
  await db.schema.dropIndex('idx_variants_tenant_product').execute();
  await db.schema.dropIndex('idx_users_tenant_active').execute();
  await db.schema.dropIndex('idx_cart_items_tenant_user').execute();
  await db.schema.dropIndex('idx_orders_tenant_created').execute();
  await db.schema.dropIndex('idx_orders_tenant_status').execute();
  await db.schema.dropIndex('idx_orders_tenant_user').execute();
  await db.schema.dropIndex('idx_products_tenant_active').execute();
  await db.schema.dropIndex('idx_products_tenant_brand').execute();
  await db.schema.dropIndex('idx_products_tenant_category').execute();
}
