import { Kysely, sql } from 'kysely';

export async function up(db: Kysely<any>): Promise<void> {
  await db.schema
    .createTable('campaign_category_targets')
    .ifNotExists()
    .addColumn('tenant_id', 'integer', (col) =>
      col.notNull().references('tenants.id').onDelete('cascade'),
    )
    .addColumn('campaign_id', 'integer', (col) =>
      col.notNull().references('marketing_campaigns.id').onDelete('cascade'),
    )
    .addColumn('category_id', 'integer', (col) =>
      col.notNull().references('categories.id').onDelete('cascade'),
    )
    .addPrimaryKeyConstraint('campaign_category_targets_pkey', [
      'campaign_id',
      'category_id',
    ])
    .execute();

  await db.schema
    .createTable('campaign_brand_targets')
    .ifNotExists()
    .addColumn('tenant_id', 'integer', (col) =>
      col.notNull().references('tenants.id').onDelete('cascade'),
    )
    .addColumn('campaign_id', 'integer', (col) =>
      col.notNull().references('marketing_campaigns.id').onDelete('cascade'),
    )
    .addColumn('brand_id', 'integer', (col) =>
      col.notNull().references('brands.id').onDelete('cascade'),
    )
    .addPrimaryKeyConstraint('campaign_brand_targets_pkey', [
      'campaign_id',
      'brand_id',
    ])
    .execute();

  await db.schema
    .createTable('campaign_product_targets')
    .ifNotExists()
    .addColumn('tenant_id', 'integer', (col) =>
      col.notNull().references('tenants.id').onDelete('cascade'),
    )
    .addColumn('campaign_id', 'integer', (col) =>
      col.notNull().references('marketing_campaigns.id').onDelete('cascade'),
    )
    .addColumn('product_id', 'integer', (col) =>
      col.notNull().references('products.id').onDelete('cascade'),
    )
    .addPrimaryKeyConstraint('campaign_product_targets_pkey', [
      'campaign_id',
      'product_id',
    ])
    .execute();

  await db.schema
    .createTable('campaign_variant_targets')
    .ifNotExists()
    .addColumn('tenant_id', 'integer', (col) =>
      col.notNull().references('tenants.id').onDelete('cascade'),
    )
    .addColumn('campaign_id', 'integer', (col) =>
      col.notNull().references('marketing_campaigns.id').onDelete('cascade'),
    )
    .addColumn('variant_id', 'integer', (col) =>
      col.notNull().references('product_variants.id').onDelete('cascade'),
    )
    .addPrimaryKeyConstraint('campaign_variant_targets_pkey', [
      'campaign_id',
      'variant_id',
    ])
    .execute();

  await db.schema
    .createIndex('idx_campaign_category_targets_tenant')
    .ifNotExists()
    .on('campaign_category_targets')
    .column('tenant_id')
    .execute();

  await db.schema
    .createIndex('idx_campaign_brand_targets_tenant')
    .ifNotExists()
    .on('campaign_brand_targets')
    .column('tenant_id')
    .execute();

  await db.schema
    .createIndex('idx_campaign_product_targets_tenant')
    .ifNotExists()
    .on('campaign_product_targets')
    .column('tenant_id')
    .execute();

  await db.schema
    .createIndex('idx_campaign_variant_targets_tenant')
    .ifNotExists()
    .on('campaign_variant_targets')
    .column('tenant_id')
    .execute();

  // Migrate legacy single target_id rows into junction tables
  await sql`
    INSERT INTO campaign_category_targets (tenant_id, campaign_id, category_id)
    SELECT tenant_id, id, target_id
    FROM marketing_campaigns
    WHERE target_id IS NOT NULL
      AND target_type IN ('category', 'categories')
    ON CONFLICT DO NOTHING
  `.execute(db);

  await sql`
    INSERT INTO campaign_brand_targets (tenant_id, campaign_id, brand_id)
    SELECT tenant_id, id, target_id
    FROM marketing_campaigns
    WHERE target_id IS NOT NULL
      AND target_type IN ('brand', 'brands')
    ON CONFLICT DO NOTHING
  `.execute(db);

  await sql`
    INSERT INTO campaign_product_targets (tenant_id, campaign_id, product_id)
    SELECT tenant_id, id, target_id
    FROM marketing_campaigns
    WHERE target_id IS NOT NULL
      AND target_type IN ('product', 'products')
    ON CONFLICT DO NOTHING
  `.execute(db);

  await sql`
    UPDATE marketing_campaigns
    SET target_type = CASE
      WHEN target_type IN ('all', 'global') THEN 'store'
      WHEN target_type = 'category' THEN 'categories'
      WHEN target_type = 'brand' THEN 'brands'
      WHEN target_type = 'product' THEN 'products'
      ELSE target_type
    END,
    target_id = NULL
  `.execute(db);
}

export async function down(db: Kysely<any>): Promise<void> {
  await db.schema.dropTable('campaign_variant_targets').ifExists().execute();
  await db.schema.dropTable('campaign_product_targets').ifExists().execute();
  await db.schema.dropTable('campaign_brand_targets').ifExists().execute();
  await db.schema.dropTable('campaign_category_targets').ifExists().execute();
}
