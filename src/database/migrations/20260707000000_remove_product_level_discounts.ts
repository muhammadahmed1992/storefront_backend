import { Kysely, sql } from 'kysely';

/**
 * Architecture Cleanup: Remove product-level discount fields.
 * Discounts are managed ONLY at variant level (product_variants.discount_percent).
 * 
 * This migration:
 * 1. Removes products.discount_percent (added by 20260520000000)
 * 2. Removes products.discount_enabled (original schema, no longer needed)
 * 3. Keeps products.show_mrp for legacy display purposes
 */
export async function up(db: Kysely<any>): Promise<void> {
  // Check if discount_percent exists on products table
  const { rows: discountPercentRows } = await sql<{ exists: boolean }>`
    SELECT EXISTS (
      SELECT 1 FROM information_schema.columns
      WHERE table_schema = 'public'
        AND table_name = 'products'
        AND column_name = 'discount_percent'
    ) AS exists
  `.execute(db);

  if (discountPercentRows[0]?.exists) {
    await db.schema
      .alterTable('products')
      .dropColumn('discount_percent')
      .execute();
    console.log('✓ Removed products.discount_percent');
  }

  // Check if discount_enabled exists on products table
  const { rows: discountEnabledRows } = await sql<{ exists: boolean }>`
    SELECT EXISTS (
      SELECT 1 FROM information_schema.columns
      WHERE table_schema = 'public'
        AND table_name = 'products'
        AND column_name = 'discount_enabled'
    ) AS exists
  `.execute(db);

  if (discountEnabledRows[0]?.exists) {
    await db.schema
      .alterTable('products')
      .dropColumn('discount_enabled')
      .execute();
    console.log('✓ Removed products.discount_enabled');
  }

  console.log('✓ Product-level discount fields removed. Single source of truth: product_variants.discount_percent');
}

export async function down(db: Kysely<any>): Promise<void> {
  // Restore columns if needed for rollback
  await db.schema
    .alterTable('products')
    .addColumn('discount_enabled', 'boolean', (col) => col.notNull().defaultTo(false))
    .execute();

  await db.schema
    .alterTable('products')
    .addColumn('discount_percent', 'numeric(5, 2)')
    .execute();

  console.log('✓ Restored product-level discount fields');
}
