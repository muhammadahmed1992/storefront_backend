import { Kysely } from 'kysely';

/**
 * Persist applied promo code on orders so notes can remain customer-facing only.
 */
export async function up(db: Kysely<any>): Promise<void> {
  await db.schema
    .alterTable('orders')
    .addColumn('applied_promo_code', 'varchar(50)', (col) => col)
    .execute();
}

export async function down(db: Kysely<any>): Promise<void> {
  await db.schema
    .alterTable('orders')
    .dropColumn('applied_promo_code')
    .execute();
}
