import { Kysely, sql } from 'kysely';

/** Phase 9.1 — slug, image, priority for storefront campaign marketing UX. */
export async function up(db: Kysely<unknown>): Promise<void> {
  await db.schema
    .alterTable('marketing_campaigns')
    .addColumn('slug', 'varchar(255)')
    .addColumn('image_url', 'text')
    .addColumn('priority', 'integer', (col) => col.notNull().defaultTo(0))
    .execute();

  await sql`
    UPDATE marketing_campaigns
    SET slug = LOWER(
      REGEXP_REPLACE(
        REGEXP_REPLACE(TRIM(title), '[^\\w\\s-]', '', 'g'),
        '[\\s_-]+',
        '-',
        'g'
      )
    )
    WHERE slug IS NULL OR slug = ''
  `.execute(db);

  await sql`
    UPDATE marketing_campaigns mc
    SET slug = mc.slug || '-' || mc.id::text
    WHERE mc.deleted_at IS NULL
      AND EXISTS (
        SELECT 1 FROM marketing_campaigns other
        WHERE other.tenant_id = mc.tenant_id
          AND other.slug = mc.slug
          AND other.id <> mc.id
          AND other.deleted_at IS NULL
      )
  `.execute(db);

  await sql`
    CREATE UNIQUE INDEX IF NOT EXISTS idx_marketing_campaigns_tenant_slug_active
    ON marketing_campaigns (tenant_id, slug)
    WHERE deleted_at IS NULL AND slug IS NOT NULL
  `.execute(db);
}

export async function down(db: Kysely<unknown>): Promise<void> {
  await sql`DROP INDEX IF EXISTS idx_marketing_campaigns_tenant_slug_active`.execute(db);

  await db.schema
    .alterTable('marketing_campaigns')
    .dropColumn('priority')
    .dropColumn('image_url')
    .dropColumn('slug')
    .execute();
}
