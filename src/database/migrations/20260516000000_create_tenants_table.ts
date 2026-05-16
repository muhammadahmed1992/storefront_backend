import { Kysely, sql } from 'kysely';

export async function up(db: Kysely<any>): Promise<void> {
  // 1. Create Core Tenants Registry Table Idempotently
  await db.schema
    .createTable('tenants')
    .ifNotExists()
    .addColumn('id', 'serial', (col) => col.primaryKey())
    .addColumn('name', 'varchar(100)', (col) => col.notNull())
    .addColumn('domain_identifier', 'varchar(255)', (col) => col.notNull().unique())
    .addColumn('storage_key', 'varchar(50)', (col) => col.notNull().unique())
    .addColumn('feature_flags', 'jsonb', (col) => col.defaultTo('{}'))
    .addColumn('is_active', 'boolean', (col) => col.defaultTo(true))
    .addColumn('created_at', 'timestamp', (col) => col.defaultTo(sql`CURRENT_TIMESTAMP`))
    .execute();

  // 2. Insert Seed Record for frictionless onboarding
  await db
    .insertInto('tenants')
    .values({
      name: 'Default Dev Tenant',
      domain_identifier: 'localhost',
      storage_key: 'dev_tenant',
      feature_flags: JSON.stringify({
        enable_coupons: true,
        enable_discounts: true,
        extended_reviews: true,
      }),
      is_active: true,
    })
    .onConflict((oc) => oc.column('domain_identifier').doNothing())
    .execute();
}

export async function down(db: Kysely<any>): Promise<void> {
  // Teardown logic if a rollback is initiated
  await db.schema.dropTable('tenants').ifExists().execute();
}
