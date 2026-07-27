import { Kysely, sql } from 'kysely';

/**
 * Phase 3.4 — soft-delete lifecycle for marketing_campaigns and promo_codes.
 * Replaces full UNIQUE on (tenant_id, code) with partial indexes so archived
 * rows do not block re-creation.
 */
export async function up(db: Kysely<any>): Promise<void> {
  await db.schema
    .alterTable('marketing_campaigns')
    .addColumn('deleted_at', 'timestamptz')
    .execute();

  await db.schema
    .alterTable('promo_codes')
    .addColumn('deleted_at', 'timestamptz')
    .execute();

  await sql`
    ALTER TABLE marketing_campaigns
    DROP CONSTRAINT IF EXISTS marketing_campaigns_tenant_code_key
  `.execute(db);

  await sql`
    ALTER TABLE promo_codes
    DROP CONSTRAINT IF EXISTS promo_codes_tenant_code_key
  `.execute(db);

  await sql`
    CREATE UNIQUE INDEX marketing_campaigns_tenant_code_active_key
    ON marketing_campaigns (tenant_id, code)
    WHERE deleted_at IS NULL AND code IS NOT NULL
  `.execute(db);

  await sql`
    CREATE UNIQUE INDEX promo_codes_tenant_code_active_key
    ON promo_codes (tenant_id, code)
    WHERE deleted_at IS NULL
  `.execute(db);
}

export async function down(db: Kysely<any>): Promise<void> {
  await sql`DROP INDEX IF EXISTS promo_codes_tenant_code_active_key`.execute(db);
  await sql`DROP INDEX IF EXISTS marketing_campaigns_tenant_code_active_key`.execute(db);

  await db.schema
    .alterTable('promo_codes')
    .addUniqueConstraint('promo_codes_tenant_code_key', ['tenant_id', 'code'])
    .execute();

  await db.schema
    .alterTable('marketing_campaigns')
    .addUniqueConstraint('marketing_campaigns_tenant_code_key', ['tenant_id', 'code'])
    .execute();

  await db.schema.alterTable('promo_codes').dropColumn('deleted_at').execute();
  await db.schema.alterTable('marketing_campaigns').dropColumn('deleted_at').execute();
}
