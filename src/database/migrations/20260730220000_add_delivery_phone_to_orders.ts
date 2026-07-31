import { Kysely } from 'kysely';

/**
 * Migration: Add delivery_phone to orders table
 * 
 * Business context:
 * - Delivery phone is structured business data, not free-form notes
 * - Enables proper order fulfillment tracking
 * - Supports delivery logistics queries
 */
export async function up(db: Kysely<any>): Promise<void> {
  await db.schema
    .alterTable('orders')
    .addColumn('delivery_phone', 'varchar(50)', (col) => col)
    .execute();

  // Create index for admin fulfillment queries (search by phone)
  await db.schema
    .createIndex('idx_orders_delivery_phone')
    .on('orders')
    .column('delivery_phone')
    .execute();
}

export async function down(db: Kysely<any>): Promise<void> {
  await db.schema
    .dropIndex('idx_orders_delivery_phone')
    .on('orders')
    .execute();

  await db.schema
    .alterTable('orders')
    .dropColumn('delivery_phone')
    .execute();
}
