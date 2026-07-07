import { Kysely, sql } from 'kysely';

/** Product-level discount % (superseded by variant-level discounts; removed in 20260707000000). */
export async function up(db: Kysely<any>): Promise<void> {
  const { rows } = await sql<{ exists: boolean }>`
    SELECT EXISTS (
      SELECT 1 FROM information_schema.columns
      WHERE table_schema = 'public'
        AND table_name = 'products'
        AND column_name = 'discount_percent'
    ) AS exists
  `.execute(db);

  if (!rows[0]?.exists) {
    await db.schema
      .alterTable('products')
      .addColumn('discount_percent', 'numeric(5, 2)')
      .execute();
  }

  console.log('✓ products.discount_percent column ready');
}

export async function down(db: Kysely<any>): Promise<void> {
  await db.schema.alterTable('products').dropColumn('discount_percent').execute();
}
