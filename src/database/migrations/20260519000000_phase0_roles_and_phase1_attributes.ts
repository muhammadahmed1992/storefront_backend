import { Kysely, sql } from 'kysely';
import {
  columnExists,
  indexExists,
  tableExists,
} from './migration-utils';

/**
 * =========================================================
 * MIGRATION UP
 * =========================================================
 */

export async function up(db: Kysely<any>): Promise<void> {
  const trx = db;
    // =========================================================
    // USERS EXTENSIONS
    // =========================================================

    if (!(await columnExists(trx, 'users', 'tenant_id'))) {
      await trx.schema
        .alterTable('users')
        .addColumn('tenant_id', 'integer', (col) =>
          col.references('tenants.id').onDelete('cascade')
        )
        .execute();

      await sql`
        UPDATE users SET tenant_id = 1 WHERE tenant_id IS NULL
      `.execute(trx);
    }

    if (!(await columnExists(trx, 'users', 'is_platform_admin'))) {
      await trx.schema
        .alterTable('users')
        .addColumn('is_platform_admin', 'boolean', (col) =>
          col.defaultTo(false).notNull()
        )
        .execute();
    }

    // =========================================================
    // PLATFORM FEATURES
    // =========================================================

    if (!(await tableExists(trx, 'platform_features'))) {
      await trx.schema
        .createTable('platform_features')
        .addColumn('id', 'serial', (col) => col.primaryKey())
        .addColumn('name', 'varchar(100)', (col) => col.notNull())
        .addColumn('slug', 'varchar(100)', (col) => col.notNull())
        .addColumn('description', 'text')
        .addColumn('is_active', 'boolean', (col) =>
          col.defaultTo(true).notNull()
        )
        .addColumn('created_at', 'timestamp', (col) =>
          col.defaultTo(sql`CURRENT_TIMESTAMP`).notNull()
        )
        .execute();

      await trx.schema
        .createTable('tenant_features')
        .addColumn('id', 'serial', (col) => col.primaryKey())
        .addColumn('tenant_id', 'integer', (col) =>
          col.notNull().references('tenants.id').onDelete('cascade')
        )
        .addColumn('feature_id', 'integer', (col) =>
          col.notNull().references('platform_features.id').onDelete('cascade')
        )
        .addColumn('is_enabled', 'boolean', (col) =>
          col.defaultTo(false).notNull()
        )
        .addColumn('configuration_json', 'jsonb', (col) =>
          col.defaultTo('{}').notNull()
        )
        .addColumn('enabled_at', 'timestamp')
        .addColumn('enabled_by', 'integer')
        .addColumn('created_at', 'timestamp', (col) =>
          col.defaultTo(sql`CURRENT_TIMESTAMP`).notNull()
        )
        .addColumn('updated_at', 'timestamp', (col) =>
          col.defaultTo(sql`CURRENT_TIMESTAMP`).notNull()
        )
        .addUniqueConstraint('tenant_features_tenant_feature_key', [
          'tenant_id',
          'feature_id',
        ])
        .execute();
    }

    // =========================================================
    // ROLE NORMALIZATION (SAFE + RELIABLE)
    // =========================================================

    await sql`
      UPDATE user_roles 
      SET name = 'tenant_admin'
      WHERE lower(name) IN ('admin', 'manager')
    `.execute(trx);

    await sql`
      UPDATE user_roles 
      SET name = 'customer'
      WHERE lower(name) = 'user'
    `.execute(trx);

    await sql`
      INSERT INTO user_roles (name)
      VALUES ('super_admin')
      ON CONFLICT (name) DO NOTHING
    `.execute(trx);

    // safer role assignment using joins (avoid subquery instability)
    await sql`
      UPDATE users
      SET role_id = ur.id
      FROM user_roles ur
      WHERE users.is_platform_admin = true
        AND ur.name = 'super_admin'
    `.execute(trx);

    await sql`
      UPDATE users
      SET role_id = ur.id
      FROM user_roles ur
      WHERE users.is_platform_admin = false
        AND ur.name = 'tenant_admin'
    `.execute(trx);

    console.log('✓ Role normalization completed');

    // =========================================================
    // ATTRIBUTE TYPES EXTENSIONS
    // =========================================================

    if (!(await columnExists(trx, 'attribute_types', 'slug'))) {
      await trx.schema
        .alterTable('attribute_types')
        .addColumn('slug', 'varchar(100)')
        .execute();
    }

    if (!(await columnExists(trx, 'attribute_types', 'is_required'))) {
      await trx.schema
        .alterTable('attribute_types')
        .addColumn('is_required', 'boolean', (col) =>
          col.defaultTo(false).notNull()
        )
        .execute();
    }

    if (!(await columnExists(trx, 'attribute_types', 'creates_variants'))) {
      await trx.schema
        .alterTable('attribute_types')
        .addColumn('creates_variants', 'boolean', (col) =>
          col.defaultTo(false).notNull()
        )
        .execute();
    }

    if (!(await columnExists(trx, 'attribute_types', 'min_value'))) {
      await trx.schema
        .alterTable('attribute_types')
        .addColumn('min_value', 'integer')
        .execute();
    }

    if (!(await columnExists(trx, 'attribute_types', 'max_value'))) {
      await trx.schema
        .alterTable('attribute_types')
        .addColumn('max_value', 'integer')
        .execute();
    }

    // slug backfill (safe)
    await sql`
      UPDATE attribute_types
      SET slug = lower(regexp_replace(trim(name), '[^a-zA-Z0-9]+', '-', 'g'))
      WHERE slug IS NULL OR slug = ''
    `.execute(trx);

    await sql`
      UPDATE attribute_types
      SET slug = 'attribute-' || id::text
      WHERE slug IS NULL OR slug = ''
    `.execute(trx);

    await sql`
      ALTER TABLE attribute_types ALTER COLUMN slug SET NOT NULL
    `.execute(trx);

    // normalize data_type
    await sql`
      UPDATE attribute_types
      SET data_type = 'text'
      WHERE data_type = 'string'
    `.execute(trx);

    // =========================================================
    // PRODUCT ATTRIBUTES
    // =========================================================

    if (!(await tableExists(trx, 'product_attributes'))) {
      await trx.schema
        .createTable('product_attributes')
        .addColumn('id', 'serial', (col) => col.primaryKey())
        .addColumn('tenant_id', 'integer', (col) =>
          col.notNull().references('tenants.id').onDelete('cascade')
        )
        .addColumn('product_id', 'integer', (col) =>
          col.notNull().references('products.id').onDelete('cascade')
        )
        .addColumn('attribute_type_id', 'integer', (col) =>
          col.notNull().references('attribute_types.id')
        )
        .addColumn('attribute_value_id', 'integer')
        .addColumn('value_string', 'varchar(500)')
        .addColumn('value_number', 'integer')
        .addColumn('value_boolean', 'boolean')
        .addColumn('value_text', 'text')
        .addColumn('created_at', 'timestamp', (col) =>
          col.defaultTo(sql`CURRENT_TIMESTAMP`).notNull()
        )
        .addColumn('updated_at', 'timestamp', (col) =>
          col.defaultTo(sql`CURRENT_TIMESTAMP`).notNull()
        )
        .addUniqueConstraint('product_attributes_product_type_key', [
          'product_id',
          'attribute_type_id',
        ])
        .execute();
    }

    // =========================================================
    // INDEXES
    // =========================================================

    if (!(await indexExists(trx, 'idx_product_attributes_tenant_product'))) {
      await trx.schema
        .createIndex('idx_product_attributes_tenant_product')
        .on('product_attributes')
        .columns(['tenant_id', 'product_id'])
        .execute();
    }
}

/**
 * =========================================================
 * MIGRATION DOWN
 * =========================================================
 */

export async function down(db: Kysely<any>): Promise<void> {
  const trx = db;
    await trx.schema.dropIndex('idx_product_attributes_tenant_product').ifExists().execute();

    await trx.schema.dropTable('product_attributes').ifExists().execute();

    await trx.schema.dropIndex('idx_attribute_types_tenant_slug').ifExists().execute();

}

