import { Kysely } from 'kysely';

/**
 * Persist checkout discount metadata on orders for admin fulfillment and reporting.
 */
export async function up(db: Kysely<any>): Promise<void> {
  await db.schema
    .alterTable('orders')
    .addColumn('discount_source', 'varchar(20)', (col) => col)
    .addColumn('discount_amount', 'numeric(10, 2)', (col) => col.defaultTo(0))
    .addColumn('applied_campaign_title', 'varchar(255)', (col) => col)
    .addColumn('applied_campaign_code', 'varchar(50)', (col) => col)
    .execute();
}

export async function down(db: Kysely<any>): Promise<void> {
  await db.schema
    .alterTable('orders')
    .dropColumn('applied_campaign_code')
    .dropColumn('applied_campaign_title')
    .dropColumn('discount_amount')
    .dropColumn('discount_source')
    .execute();
}
