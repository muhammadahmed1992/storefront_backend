import { Kysely, sql } from 'kysely';

export async function up(db: Kysely<any>): Promise<void> {
  // Variant Additional Contents Table
  await db.schema
    .createTable('variant_additional_contents')
    .ifNotExists()
    .addColumn('id', 'serial', (col) => col.primaryKey())
    .addColumn('tenant_id', 'integer', (col) => col.notNull().references('tenants.id').onDelete('cascade'))
    .addColumn('variant_id', 'integer', (col) => col.notNull().references('product_variants.id').onDelete('cascade'))
    .addColumn('content_type', 'varchar(50)', (col) => col.notNull()) // 'ingredient', 'feature', 'spec', 'warranty'
    .addColumn('title', 'varchar(100)', (col) => col.notNull())
    .addColumn('body', 'text', (col) => col.notNull())
    .addColumn('display_order', 'integer', (col) => col.defaultTo(0))
    .addColumn('created_at', 'timestamp', (col) => col.defaultTo(sql`CURRENT_TIMESTAMP`))
    .execute();

  // Marketing Campaigns Table
  await db.schema
    .createTable('marketing_campaigns')
    .ifNotExists()
    .addColumn('id', 'serial', (col) => col.primaryKey())
    .addColumn('tenant_id', 'integer', (col) => col.notNull().references('tenants.id').onDelete('cascade'))
    .addColumn('title', 'varchar(255)', (col) => col.notNull())
    .addColumn('description', 'text')
    .addColumn('type', 'varchar(20)', (col) => col.notNull()) // 'coupon', 'campaign', 'automatic_discount'
    .addColumn('code', 'varchar(50)') // NULL if automatic campaign discount
    .addColumn('discount_type', 'varchar(20)', (col) => col.notNull()) // 'percent', 'fixed_amount'
    .addColumn('discount_value', 'numeric(10, 2)', (col) => col.notNull())
    .addColumn('min_order_amount', 'numeric(10, 2)', (col) => col.defaultTo(0.00))
    .addColumn('max_discount_amount', 'numeric(10, 2)')
    .addColumn('valid_from', 'timestamp', (col) => col.notNull())
    .addColumn('valid_until', 'timestamp', (col) => col.notNull())
    .addColumn('is_active', 'boolean', (col) => col.defaultTo(true))
    .addColumn('target_type', 'varchar(20)', (col) => col.notNull()) // 'global', 'category', 'brand', 'product'
    .addColumn('target_id', 'integer')
    .addColumn('created_at', 'timestamp', (col) => col.defaultTo(sql`CURRENT_TIMESTAMP`))
    // Changes global uniqueness to tenant-scoped uniqueness
    .addUniqueConstraint('marketing_campaigns_tenant_code_key', ['tenant_id', 'code'])
    .execute();

  // Product Reviews Table
  await db.schema
    .createTable('product_reviews')
    .ifNotExists()
    .addColumn('id', 'serial', (col) => col.primaryKey())
    .addColumn('tenant_id', 'integer', (col) => col.notNull().references('tenants.id').onDelete('cascade'))
    .addColumn('product_id', 'integer', (col) => col.notNull().references('products.id').onDelete('cascade'))
    .addColumn('display_name', 'varchar(100)', (col) => col.notNull())
    .addColumn('rating', 'integer', (col) => col.notNull().check(sql`rating >= 1 AND rating <= 5`))
    .addColumn('comment', 'text', (col) => col.notNull())
    .addColumn('is_approved', 'boolean', (col) => col.defaultTo(false))
    .addColumn('created_at', 'timestamp', (col) => col.defaultTo(sql`CURRENT_TIMESTAMP`))
    .execute();

  // Admin Notifications Table
  await db.schema
    .createTable('admin_notifications')
    .ifNotExists()
    .addColumn('id', 'serial', (col) => col.primaryKey())
    .addColumn('tenant_id', 'integer', (col) => col.notNull().references('tenants.id').onDelete('cascade'))
    .addColumn('event_type', 'varchar(50)', (col) => col.notNull()) // 'order_placed', 'price_changed', 'new_review', 'stock_low'
    .addColumn('reference_id', 'integer', (col) => col.notNull()) // Maps to corresponding entities per tenant
    .addColumn('message', 'text', (col) => col.notNull())
    .addColumn('is_read', 'boolean', (col) => col.defaultTo(false))
    .addColumn('created_at', 'timestamp', (col) => col.defaultTo(sql`CURRENT_TIMESTAMP`))
    .execute();

  // Architectural Indexes for Tenant queries & reference resolutions
  await db.schema.createIndex('idx_vac_variant_id').on('variant_additional_contents').column('variant_id').execute();
  await db.schema.createIndex('idx_pr_product_id').on('product_reviews').column('product_id').execute();
  await db.schema.createIndex('idx_an_tenant_unread').on('admin_notifications').columns(['tenant_id', 'is_read']).execute();
}

export async function down(db: Kysely<any>): Promise<void> {
  await db.schema.dropTable('admin_notifications').ifExists().execute();
  await db.schema.dropTable('product_reviews').ifExists().execute();
  await db.schema.dropTable('marketing_campaigns').ifExists().execute();
  await db.schema.dropTable('variant_additional_contents').ifExists().execute();
}