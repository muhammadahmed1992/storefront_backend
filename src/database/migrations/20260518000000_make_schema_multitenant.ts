import { Kysely, sql } from 'kysely';
import { indexExists } from './migration-utils';

/**
 * =========================================================
 * SAFE HELPERS (Kysely-native, no raw DO blocks)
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
    // 1. GLOBAL TABLES
    // =========================================================

    await trx.schema
      .createTable('tenants')
      .ifNotExists()
      .addColumn('id', 'serial', (col) => col.primaryKey())
      .addColumn('name', 'varchar(100)', (col) => col.notNull())
      .addColumn('domain_identifier', 'varchar(255)', (col) => col.notNull())
      .addColumn('storage_key', 'varchar(50)', (col) => col.notNull())
      .addColumn('feature_flags', 'jsonb', (col) => col.defaultTo('{}'))
      .addColumn('is_active', 'boolean', (col) => col.defaultTo(true))
      .addColumn('created_at', 'timestamp', (col) =>
        col.defaultTo(sql`CURRENT_TIMESTAMP`)
      )
      .execute();

    // UNIQUE: tenants
    if (!(await constraintExists(trx, 'tenants_domain_identifier_key'))) {
      await trx.schema
        .alterTable('tenants')
        .addUniqueConstraint('tenants_domain_identifier_key', [
          'domain_identifier',
        ])
        .execute();
    }

    if (!(await constraintExists(trx, 'tenants_storage_key_key'))) {
      await trx.schema
        .alterTable('tenants')
        .addUniqueConstraint('tenants_storage_key_key', ['storage_key'])
        .execute();
    }

    // =========================================================
    // USER ROLES
    // =========================================================

    await trx.schema
      .createTable('user_roles')
      .ifNotExists()
      .addColumn('id', 'serial', (col) => col.primaryKey())
      .addColumn('name', 'varchar(100)', (col) => col.notNull())
      .execute();

    if (!(await constraintExists(trx, 'user_roles_name_key'))) {
      await trx.schema
        .alterTable('user_roles')
        .addUniqueConstraint('user_roles_name_key', ['name'])
        .execute();
    }

    // =========================================================
    // USERS
    // =========================================================

    await trx.schema
      .createTable('users')
      .ifNotExists()
      .addColumn('id', 'serial', (col) => col.primaryKey())
      .addColumn('tenant_id', 'integer', (col) => col.notNull())
      .addColumn('email', 'varchar(255)', (col) => col.notNull())
      .addColumn('role_id', 'integer', (col) => col.notNull().defaultTo(1))
      .addColumn('created_at', 'timestamptz', (col) =>
        col.defaultTo(sql`CURRENT_TIMESTAMP`)
      )
      .addColumn('updated_at', 'timestamptz', (col) =>
        col.defaultTo(sql`CURRENT_TIMESTAMP`)
      )
      .execute();

    if (!(await constraintExists(trx, 'users_tenant_email_key'))) {
      await trx.schema
        .alterTable('users')
        .addUniqueConstraint('users_tenant_email_key', [
          'tenant_id',
          'email',
        ])
        .execute();
    }

    // =========================================================
    // CATEGORIES
    // =========================================================

    await trx.schema
      .createTable('categories')
      .ifNotExists()
      .addColumn('id', 'serial', (col) => col.primaryKey())
      .addColumn('tenant_id', 'integer', (col) => col.notNull())
      .addColumn('name', 'varchar(100)', (col) => col.notNull())
      .addColumn('slug', 'varchar(100)')
      .addColumn('parent_id', 'integer')
      .execute();

    if (!(await constraintExists(trx, 'categories_tenant_name_key'))) {
      await trx.schema
        .alterTable('categories')
        .addUniqueConstraint('categories_tenant_name_key', [
          'tenant_id',
          'name',
        ])
        .execute();
    }

    if (!(await constraintExists(trx, 'categories_tenant_slug_key'))) {
      await trx.schema
        .alterTable('categories')
        .addUniqueConstraint('categories_tenant_slug_key', [
          'tenant_id',
          'slug',
        ])
        .execute();
    }

    // =========================================================
    // BRANDS
    // =========================================================

    await trx.schema
      .createTable('brands')
      .ifNotExists()
      .addColumn('id', 'serial', (col) => col.primaryKey())
      .addColumn('tenant_id', 'integer', (col) => col.notNull())
      .addColumn('name', 'varchar(100)', (col) => col.notNull())
      .addColumn('slug', 'varchar(100)')
      .execute();

    if (!(await constraintExists(trx, 'brands_tenant_name_key'))) {
      await trx.schema
        .alterTable('brands')
        .addUniqueConstraint('brands_tenant_name_key', [
          'tenant_id',
          'name',
        ])
        .execute();
    }

    if (!(await constraintExists(trx, 'brands_tenant_slug_key'))) {
      await trx.schema
        .alterTable('brands')
        .addUniqueConstraint('brands_tenant_slug_key', [
          'tenant_id',
          'slug',
        ])
        .execute();
    }

    // =========================================================
    // PRODUCTS
    // =========================================================

    await trx.schema
      .createTable('products')
      .ifNotExists()
      .addColumn('id', 'serial', (col) => col.primaryKey())
      .addColumn('tenant_id', 'integer', (col) => col.notNull())
      .addColumn('sku', 'varchar(100)')
      .addColumn('name', 'varchar(255)', (col) => col.notNull())
      .addColumn('category_id', 'integer', (col) => col.notNull())
      .addColumn('brand_id', 'integer', (col) => col.notNull())
      .execute();

    if (!(await constraintExists(trx, 'products_tenant_sku_key'))) {
      await trx.schema
        .alterTable('products')
        .addUniqueConstraint('products_tenant_sku_key', [
          'tenant_id',
          'sku',
        ])
        .execute();
    }

    // =========================================================
    // PRODUCT VARIANTS
    // =========================================================

    await trx.schema
      .createTable('product_variants')
      .ifNotExists()
      .addColumn('id', 'serial', (col) => col.primaryKey())
      .addColumn('tenant_id', 'integer', (col) => col.notNull())
      .addColumn('product_id', 'integer', (col) => col.notNull())
      .addColumn('sku', 'varchar(100)', (col) => col.notNull())
      .addColumn('selling_price', 'decimal', (col) =>
        col.notNull()
      )
      .execute();

    if (
      !(await constraintExists(trx, 'product_variants_tenant_sku_key'))
    ) {
      await trx.schema
        .alterTable('product_variants')
        .addUniqueConstraint('product_variants_tenant_sku_key', [
          'tenant_id',
          'sku',
        ])
        .execute();
    }

    // =========================================================
    // INDEXES (SAFE)
    // =========================================================

    if (!(await indexExists(trx, 'idx_categories_parent'))) {
      await trx.schema
        .createIndex('idx_categories_parent')
        .on('categories')
        .column('parent_id')
        .execute();
    }

    if (!(await indexExists(trx, 'idx_products_tenant'))) {
      await trx.schema
        .createIndex('idx_products_tenant')
        .on('products')
        .column('tenant_id')
        .execute();
    }

    if (!(await indexExists(trx, 'idx_variants_product'))) {
      await trx.schema
        .createIndex('idx_variants_product')
        .on('product_variants')
        .column('product_id')
        .execute();
    }
}

/**
 * =========================================================
 * MIGRATION DOWN
 * =========================================================
 */

export async function down(db: Kysely<any>): Promise<void> {
  await db.schema.dropTable('product_variants').ifExists().execute();
  await db.schema.dropTable('products').ifExists().execute();
  await db.schema.dropTable('brands').ifExists().execute();
  await db.schema.dropTable('categories').ifExists().execute();
  await db.schema.dropTable('users').ifExists().execute();
  await db.schema.dropTable('user_roles').ifExists().execute();
  await db.schema.dropTable('tenants').ifExists().execute();
}