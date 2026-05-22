import { Kysely, sql } from 'kysely';
import { indexExists } from './migration-utils';

/**
 * =========================================================
 * SAFE CHECK HELPERS
 * =========================================================
 */

async function constraintExists(
  db: Kysely<any>,
  name: string
): Promise<boolean> {
  const result = await db
    .selectFrom('pg_constraint')
    .select('conname')
    .where('conname', '=', name)
    .executeTakeFirst();

  return !!result;
}

/**
 * =========================================================
 * MIGRATION UP
 * =========================================================
 */

export async function up(db: Kysely<any>): Promise<void> {
  const trx = db;
    // =========================================================
    // 1. VARIANT ADDITIONAL CONTENTS
    // =========================================================

    await trx.schema
      .createTable('variant_additional_contents')
      .ifNotExists()
      .addColumn('id', 'serial', (col) => col.primaryKey())
      .addColumn('tenant_id', 'integer', (col) => col.notNull())
      .addColumn('variant_id', 'integer', (col) => col.notNull())
      .addColumn('content_type', 'varchar(50)', (col) => col.notNull())
      .addColumn('title', 'varchar(100)', (col) => col.notNull())
      .addColumn('body', 'text', (col) => col.notNull())
      .addColumn('display_order', 'integer', (col) => col.defaultTo(0))
      .addColumn('created_at', 'timestamp', (col) =>
        col.defaultTo(sql`CURRENT_TIMESTAMP`)
      )
      .execute();

    // =========================================================
    // MARKETING CAMPAIGNS
    // =========================================================

    await trx.schema
      .createTable('marketing_campaigns')
      .ifNotExists()
      .addColumn('id', 'serial', (col) => col.primaryKey())
      .addColumn('tenant_id', 'integer', (col) => col.notNull())
      .addColumn('title', 'varchar(255)', (col) => col.notNull())
      .addColumn('description', 'text')
      .addColumn('type', 'varchar(20)', (col) => col.notNull())
      .addColumn('code', 'varchar(50)')
      .addColumn('discount_type', 'varchar(20)', (col) => col.notNull())
      .addColumn('discount_value', 'decimal', (col) => col.notNull())
      .addColumn('min_order_amount', 'decimal', (col) =>
        col.defaultTo(0.0)
      )
      .addColumn('max_discount_amount', 'decimal')
      .addColumn('valid_from', 'timestamp', (col) => col.notNull())
      .addColumn('valid_until', 'timestamp', (col) => col.notNull())
      .addColumn('is_active', 'boolean', (col) => col.defaultTo(true))
      .addColumn('target_type', 'varchar(20)', (col) => col.notNull())
      .addColumn('target_id', 'integer')
      .addColumn('created_at', 'timestamp', (col) =>
        col.defaultTo(sql`CURRENT_TIMESTAMP`)
      )
      .execute();

    // UNIQUE: tenant scoped campaign code
    if (
      !(await constraintExists(
        trx,
        'marketing_campaigns_tenant_code_key'
      ))
    ) {
      await trx.schema
        .alterTable('marketing_campaigns')
        .addUniqueConstraint('marketing_campaigns_tenant_code_key', [
          'tenant_id',
          'code',
        ])
        .execute();
    }

    // =========================================================
    // PRODUCT REVIEWS
    // =========================================================

    await trx.schema
      .createTable('product_reviews')
      .ifNotExists()
      .addColumn('id', 'serial', (col) => col.primaryKey())
      .addColumn('tenant_id', 'integer', (col) => col.notNull())
      .addColumn('product_id', 'integer', (col) => col.notNull())
      .addColumn('display_name', 'varchar(100)', (col) => col.notNull())
      .addColumn('rating', 'integer', (col) =>
        col.notNull().check(sql`rating >= 1 AND rating <= 5`)
      )
      .addColumn('comment', 'text', (col) => col.notNull())
      .addColumn('is_approved', 'boolean', (col) => col.defaultTo(false))
      .addColumn('created_at', 'timestamp', (col) =>
        col.defaultTo(sql`CURRENT_TIMESTAMP`)
      )
      .execute();

    // =========================================================
    // ADMIN NOTIFICATIONS
    // =========================================================

    await trx.schema
      .createTable('admin_notifications')
      .ifNotExists()
      .addColumn('id', 'serial', (col) => col.primaryKey())
      .addColumn('tenant_id', 'integer', (col) => col.notNull())
      .addColumn('event_type', 'varchar(50)', (col) => col.notNull())
      .addColumn('reference_id', 'integer', (col) => col.notNull())
      .addColumn('message', 'text', (col) => col.notNull())
      .addColumn('is_read', 'boolean', (col) => col.defaultTo(false))
      .addColumn('created_at', 'timestamp', (col) =>
        col.defaultTo(sql`CURRENT_TIMESTAMP`)
      )
      .execute();

    // =========================================================
    // INDEXES (SAFE)
    // =========================================================

    if (!(await indexExists(trx, 'idx_vac_variant_id'))) {
      await trx.schema
        .createIndex('idx_vac_variant_id')
        .on('variant_additional_contents')
        .column('variant_id')
        .execute();
    }

    if (!(await indexExists(trx, 'idx_pr_product_id'))) {
      await trx.schema
        .createIndex('idx_pr_product_id')
        .on('product_reviews')
        .column('product_id')
        .execute();
    }

    if (!(await indexExists(trx, 'idx_an_tenant_unread'))) {
      await trx.schema
        .createIndex('idx_an_tenant_unread')
        .on('admin_notifications')
        .columns(['tenant_id', 'is_read'])
        .execute();
    }
}

/**
 * =========================================================
 * MIGRATION DOWN
 * =========================================================
 */

export async function down(db: Kysely<any>): Promise<void> {
  await db.schema.dropTable('admin_notifications').ifExists().execute();
  await db.schema.dropTable('product_reviews').ifExists().execute();
  await db.schema.dropTable('marketing_campaigns').ifExists().execute();
  await db.schema
    .dropTable('variant_additional_contents')
    .ifExists()
    .execute();
}