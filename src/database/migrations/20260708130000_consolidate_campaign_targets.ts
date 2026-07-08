import { Kysely, sql } from 'kysely';

export async function up(db: Kysely<any>): Promise<void> {
  await db.schema
    .createTable('campaign_targets')
    .ifNotExists()
    .addColumn('id', 'serial', (col) => col.primaryKey())
    .addColumn('tenant_id', 'integer', (col) =>
      col.notNull().references('tenants.id').onDelete('cascade'),
    )
    .addColumn('campaign_id', 'integer', (col) =>
      col.notNull().references('marketing_campaigns.id').onDelete('cascade'),
    )
    .addColumn('target_type', 'varchar(20)', (col) => col.notNull())
    .addColumn('target_id', 'integer', (col) => col.notNull())
    .addColumn('created_at', 'timestamp', (col) =>
      col.defaultTo(sql`CURRENT_TIMESTAMP`).notNull(),
    )
    .addUniqueConstraint('campaign_targets_campaign_type_id_key', [
      'campaign_id',
      'target_type',
      'target_id',
    ])
    .execute();

  await db.schema
    .createIndex('idx_campaign_targets_tenant')
    .ifNotExists()
    .on('campaign_targets')
    .column('tenant_id')
    .execute();

  await db.schema
    .createIndex('idx_campaign_targets_campaign')
    .ifNotExists()
    .on('campaign_targets')
    .column('campaign_id')
    .execute();

  await sql`
    INSERT INTO campaign_targets (tenant_id, campaign_id, target_type, target_id)
    SELECT tenant_id, campaign_id, 'category', category_id
    FROM campaign_category_targets
    ON CONFLICT DO NOTHING
  `.execute(db);

  await sql`
    INSERT INTO campaign_targets (tenant_id, campaign_id, target_type, target_id)
    SELECT tenant_id, campaign_id, 'brand', brand_id
    FROM campaign_brand_targets
    ON CONFLICT DO NOTHING
  `.execute(db);

  await sql`
    INSERT INTO campaign_targets (tenant_id, campaign_id, target_type, target_id)
    SELECT tenant_id, campaign_id, 'product', product_id
    FROM campaign_product_targets
    ON CONFLICT DO NOTHING
  `.execute(db);

  await sql`
    INSERT INTO campaign_targets (tenant_id, campaign_id, target_type, target_id)
    SELECT tenant_id, campaign_id, 'variant', variant_id
    FROM campaign_variant_targets
    ON CONFLICT DO NOTHING
  `.execute(db);

  await db.schema.dropTable('campaign_variant_targets').ifExists().execute();
  await db.schema.dropTable('campaign_product_targets').ifExists().execute();
  await db.schema.dropTable('campaign_brand_targets').ifExists().execute();
  await db.schema.dropTable('campaign_category_targets').ifExists().execute();
}

export async function down(db: Kysely<any>): Promise<void> {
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
    .addPrimaryKeyConstraint('campaign_brand_targets_pkey', ['campaign_id', 'brand_id'])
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
    .addPrimaryKeyConstraint('campaign_product_targets_pkey', ['campaign_id', 'product_id'])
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
    .addPrimaryKeyConstraint('campaign_variant_targets_pkey', ['campaign_id', 'variant_id'])
    .execute();

  await sql`
    INSERT INTO campaign_category_targets (tenant_id, campaign_id, category_id)
    SELECT tenant_id, campaign_id, target_id
    FROM campaign_targets
    WHERE target_type = 'category'
    ON CONFLICT DO NOTHING
  `.execute(db);

  await sql`
    INSERT INTO campaign_brand_targets (tenant_id, campaign_id, brand_id)
    SELECT tenant_id, campaign_id, target_id
    FROM campaign_targets
    WHERE target_type = 'brand'
    ON CONFLICT DO NOTHING
  `.execute(db);

  await sql`
    INSERT INTO campaign_product_targets (tenant_id, campaign_id, product_id)
    SELECT tenant_id, campaign_id, target_id
    FROM campaign_targets
    WHERE target_type = 'product'
    ON CONFLICT DO NOTHING
  `.execute(db);

  await sql`
    INSERT INTO campaign_variant_targets (tenant_id, campaign_id, variant_id)
    SELECT tenant_id, campaign_id, target_id
    FROM campaign_targets
    WHERE target_type = 'variant'
    ON CONFLICT DO NOTHING
  `.execute(db);

  await db.schema.dropTable('campaign_targets').ifExists().execute();
}
