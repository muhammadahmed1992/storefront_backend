import { Kysely, sql } from 'kysely';

/** Variant-level discount % — replaces product-level discounts (feature-gated). */
export async function up(db: Kysely<any>): Promise<void> {
  const { rows } = await sql<{ exists: boolean }>`
    SELECT EXISTS (
      SELECT 1 FROM information_schema.columns
      WHERE table_schema = 'public'
        AND table_name = 'product_variants'
        AND column_name = 'discount_percent'
    ) AS exists
  `.execute(db);

  if (!rows[0]?.exists) {
    await db.schema
      .alterTable('product_variants')
      .addColumn('discount_percent', 'numeric(5, 2)')
      .execute();
  }

  console.log('✓ product_variants.discount_percent column ready');
}

export async function down(db: Kysely<any>): Promise<void> {
  await db.schema.alterTable('product_variants').dropColumn('discount_percent').execute();
}
