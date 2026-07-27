import { Kysely, sql } from 'kysely';

/** Backfill tenant_features for currency_configuration (and any future platform features). */
export async function up(db: Kysely<any>): Promise<void> {
  await sql`
    INSERT INTO tenant_features (tenant_id, feature_id, is_enabled)
    SELECT t.id, pf.id, false
    FROM tenants t
    CROSS JOIN platform_features pf
    WHERE pf.slug = 'currency_configuration'
      AND pf.is_active = true
      AND t.deleted_at IS NULL
      AND NOT EXISTS (
        SELECT 1 FROM tenant_features tf
        WHERE tf.tenant_id = t.id AND tf.feature_id = pf.id
      )
  `.execute(db);
}

export async function down(db: Kysely<any>): Promise<void> {
  await sql`
    DELETE FROM tenant_features tf
    USING platform_features pf
    WHERE tf.feature_id = pf.id
      AND pf.slug = 'currency_configuration'
  `.execute(db);
}
