import { Kysely, sql } from 'kysely';

export async function up(db: Kysely<any>): Promise<void> {
  // 1. Drop dead duplicate column — canonical flags live in platform_features + tenant_features
  await db.schema.alterTable('tenants').dropColumn('feature_flags').execute();

  // 2. Drop legacy single-target column — canonical targets live in campaign_targets
  await db.schema.alterTable('marketing_campaigns').dropColumn('target_id').execute();

  // 4. Variant discount bounds (NULL allowed)
  await sql`
    ALTER TABLE product_variants
    ADD CONSTRAINT product_variants_discount_percent_check
    CHECK (discount_percent IS NULL OR (discount_percent >= 0 AND discount_percent <= 100))
  `.execute(db);

  // 5. Campaign target scope (matches CAMPAIGN_TARGET_TYPES in campaign.dto.ts)
  await sql`
    ALTER TABLE marketing_campaigns
    ADD CONSTRAINT marketing_campaigns_target_type_check
    CHECK (target_type IN ('store', 'categories', 'brands', 'products', 'variants'))
  `.execute(db);

  // 6. Discount type enums
  await sql`
    ALTER TABLE marketing_campaigns
    ADD CONSTRAINT marketing_campaigns_discount_type_check
    CHECK (discount_type IN ('percent', 'fixed_amount'))
  `.execute(db);

  await sql`
    ALTER TABLE promo_codes
    ADD CONSTRAINT promo_codes_discount_type_check
    CHECK (discount_type IN ('percent', 'fixed_amount'))
  `.execute(db);

  // 7. users.tenant_id already nullable for platform admins — verified, no migration needed

  // 8. Partial unique index: platform admin emails must be globally unique
  await sql`
    CREATE UNIQUE INDEX users_platform_admin_email_key
    ON users (email)
    WHERE is_platform_admin = true
  `.execute(db);

  // 9. Campaign lookup index
  await db.schema
    .createIndex('idx_marketing_campaigns_tenant_active_dates')
    .ifNotExists()
    .on('marketing_campaigns')
    .columns(['tenant_id', 'is_active', 'valid_from', 'valid_until'])
    .execute();

  // 10. Promotion lookup index
  await db.schema
    .createIndex('idx_promo_codes_tenant_active')
    .ifNotExists()
    .on('promo_codes')
    .columns(['tenant_id', 'is_active'])
    .execute();
}

export async function down(db: Kysely<any>): Promise<void> {
  await db.schema.dropIndex('idx_promo_codes_tenant_active').ifExists().execute();
  await db.schema.dropIndex('idx_marketing_campaigns_tenant_active_dates').ifExists().execute();

  await sql`DROP INDEX IF EXISTS users_platform_admin_email_key`.execute(db);

  await sql`
    ALTER TABLE promo_codes
    DROP CONSTRAINT IF EXISTS promo_codes_discount_type_check
  `.execute(db);

  await sql`
    ALTER TABLE marketing_campaigns
    DROP CONSTRAINT IF EXISTS marketing_campaigns_discount_type_check
  `.execute(db);

  await sql`
    ALTER TABLE marketing_campaigns
    DROP CONSTRAINT IF EXISTS marketing_campaigns_target_type_check
  `.execute(db);

  await sql`
    ALTER TABLE product_variants
    DROP CONSTRAINT IF EXISTS product_variants_discount_percent_check
  `.execute(db);

  await db.schema
    .alterTable('marketing_campaigns')
    .addColumn('target_id', 'integer')
    .execute();

  await db.schema
    .alterTable('tenants')
    .addColumn('feature_flags', 'jsonb', (col) => col.defaultTo('{}'))
    .execute();
}
