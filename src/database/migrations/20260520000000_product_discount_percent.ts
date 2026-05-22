import { Kysely } from 'kysely';
import { columnExists } from './migration-utils';

/**
 * Product-level discount support (feature-gated later)
 */

export async function up(db: Kysely<any>): Promise<void> {
  const trx = db;
  const exists = await columnExists(trx, 'products', 'discount_percent');

  if (!exists) {
    await trx.schema
      .alterTable('products')
      .addColumn('discount_percent', 'numeric(5, 2)')
      .execute();
  }

  console.log('✓ products.discount_percent column ready');
}

/**
 * =========================================================
 * DOWN (SAFE GUARDED DROP)
 * =========================================================
 */

export async function down(db: Kysely<any>): Promise<void> {
  const trx = db;
  const exists = await columnExists(trx, 'products', 'discount_percent');

  if (exists) {
    await trx.schema
      .alterTable('products')
      .dropColumn('discount_percent')
      .execute();
  }
}

