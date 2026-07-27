import { Kysely, sql } from 'kysely';

/** Phase 10.1 — single currency per tenant with super-admin feature gating. */
export async function up(db: Kysely<any>): Promise<void> {
  await db.schema
    .alterTable('tenants')
    .addColumn('currency_code', 'varchar(3)', (col) => col.notNull().defaultTo('PKR'))
    .execute();

  await db.schema
    .alterTable('orders')
    .addColumn('currency_code', 'varchar(3)', (col) => col.notNull().defaultTo('PKR'))
    .execute();

  await sql`
    UPDATE orders o
    SET currency_code = COALESCE(c.code, 'PKR')
    FROM currency c
    WHERE c.id = o.currency_id
  `.execute(db);

  for (const row of [{ code: 'GBP' }, { code: 'AED' }, { code: 'SAR' }]) {
    const existing = await db
      .selectFrom('currency')
      .select('id')
      .where('code', '=', row.code)
      .executeTakeFirst();
    if (!existing) {
      await db.insertInto('currency').values(row).execute();
    }
  }

  await db
    .insertInto('platform_features')
    .values({
      name: 'Currency Configuration',
      slug: 'currency_configuration',
      description: 'Allow tenant administrators to choose the store currency',
      is_active: true,
    })
    .execute();
}

export async function down(db: Kysely<any>): Promise<void> {
  await db
    .deleteFrom('platform_features')
    .where('slug', '=', 'currency_configuration')
    .execute();

  await db.schema.alterTable('orders').dropColumn('currency_code').execute();
  await db.schema.alterTable('tenants').dropColumn('currency_code').execute();
}
