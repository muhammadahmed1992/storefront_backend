import { Kysely, sql } from 'kysely';

/**
 * Phase 0: Normalize user_roles names (super_admin, tenant_admin, customer)
 * Phase 1: Extend attribute_types + product_attributes table
 */
async function columnExists(db: Kysely<any>, table: string, column: string): Promise<boolean> {
  const { rows } = await sql<{ exists: boolean }>`
    SELECT EXISTS (
      SELECT 1 FROM information_schema.columns
      WHERE table_schema = 'public'
        AND table_name = ${table}
        AND column_name = ${column}
    ) AS exists
  `.execute(db);
  return !!rows[0]?.exists;
}

async function addColumnIfMissing(
  db: Kysely<any>,
  table: string,
  column: string,
  definition: string,
): Promise<void> {
  if (!(await columnExists(db, table, column))) {
    await sql.raw(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`).execute(db);
  }
}

export async function up(db: Kysely<any>): Promise<void> {
  // =========================================================================
  // PREREQUISITES (safe if 20260518000003 was not applied yet)
  // =========================================================================

  if (!(await columnExists(db, 'users', 'tenant_id'))) {
    await db.schema
      .alterTable('users')
      .addColumn('tenant_id', 'integer', (col) => col.references('tenants.id').onDelete('cascade'))
      .execute();
    await sql`UPDATE users SET tenant_id = 1 WHERE tenant_id IS NULL`.execute(db);
  }

  await addColumnIfMissing(db, 'users', 'is_platform_admin', 'boolean NOT NULL DEFAULT false');

  const platformFeaturesExists = await sql<{ exists: boolean }>`
    SELECT EXISTS (
      SELECT 1 FROM information_schema.tables
      WHERE table_schema = 'public' AND table_name = 'platform_features'
    ) AS exists
  `.execute(db);

  if (!platformFeaturesExists.rows[0]?.exists) {
    await db.schema
      .createTable('platform_features')
      .ifNotExists()
      .addColumn('id', 'serial', (col) => col.primaryKey())
      .addColumn('name', 'varchar(100)', (col) => col.notNull().unique())
      .addColumn('slug', 'varchar(100)', (col) => col.notNull().unique())
      .addColumn('description', 'text')
      .addColumn('is_active', 'boolean', (col) => col.defaultTo(true).notNull())
      .addColumn('created_at', 'timestamp', (col) =>
        col.defaultTo(sql`CURRENT_TIMESTAMP`).notNull(),
      )
      .execute();

    await db.schema
      .createTable('tenant_features')
      .ifNotExists()
      .addColumn('id', 'serial', (col) => col.primaryKey())
      .addColumn('tenant_id', 'integer', (col) =>
        col.notNull().references('tenants.id').onDelete('cascade'),
      )
      .addColumn('feature_id', 'integer', (col) =>
        col.notNull().references('platform_features.id').onDelete('cascade'),
      )
      .addColumn('is_enabled', 'boolean', (col) => col.defaultTo(false).notNull())
      .addColumn('configuration_json', 'jsonb', (col) => col.defaultTo('{}').notNull())
      .addColumn('enabled_at', 'timestamp')
      .addColumn('enabled_by', 'integer', (col) => col.references('users.id'))
      .addColumn('created_at', 'timestamp', (col) =>
        col.defaultTo(sql`CURRENT_TIMESTAMP`).notNull(),
      )
      .addColumn('updated_at', 'timestamp', (col) =>
        col.defaultTo(sql`CURRENT_TIMESTAMP`).notNull(),
      )
      .addUniqueConstraint('tenant_features_tenant_feature_key', ['tenant_id', 'feature_id'])
      .execute();
  }

  // =========================================================================
  // PHASE 0 — ROLE NAME NORMALIZATION
  // =========================================================================

  await sql`
    UPDATE user_roles SET name = 'tenant_admin'
    WHERE lower(name) IN ('admin', 'manager')
  `.execute(db);

  await sql`UPDATE user_roles SET name = 'customer' WHERE lower(name) = 'user'`.execute(db);

  await sql`
    INSERT INTO user_roles (name)
    VALUES ('super_admin')
    ON CONFLICT (name) DO NOTHING
  `.execute(db);

  await sql`
    UPDATE users u
    SET role_id = (SELECT id FROM user_roles WHERE name = 'super_admin' LIMIT 1)
    WHERE u.is_platform_admin = true
  `.execute(db);

  await sql`
    UPDATE users u
    SET role_id = (SELECT id FROM user_roles WHERE name = 'tenant_admin' LIMIT 1)
    WHERE u.is_platform_admin = false
      AND u.role_id IN (SELECT id FROM user_roles WHERE name = 'tenant_admin')
      AND u.role_id IS DISTINCT FROM (SELECT id FROM user_roles WHERE name = 'customer' LIMIT 1)
  `.execute(db);

  // Remove duplicate tenant_admin row if manager was renamed separately (keep one)
  await sql`
    DELETE FROM user_roles ur
    WHERE ur.name = 'tenant_admin'
      AND ur.id NOT IN (
        SELECT MIN(id) FROM user_roles WHERE name = 'tenant_admin'
      )
  `.execute(db);

  console.log('✓ User roles normalized to super_admin / tenant_admin / customer');

  // =========================================================================
  // PHASE 1 — ATTRIBUTE TYPES EXTENSIONS
  // =========================================================================

  await addColumnIfMissing(db, 'attribute_types', 'slug', 'varchar(100)');
  await addColumnIfMissing(db, 'attribute_types', 'is_required', 'boolean NOT NULL DEFAULT false');
  await addColumnIfMissing(db, 'attribute_types', 'creates_variants', 'boolean NOT NULL DEFAULT false');
  await addColumnIfMissing(db, 'attribute_types', 'min_value', 'numeric(15, 4)');
  await addColumnIfMissing(db, 'attribute_types', 'max_value', 'numeric(15, 4)');

  // Backfill slug from name where empty
  await sql`
    UPDATE attribute_types
    SET slug = lower(regexp_replace(trim(name), '[^a-zA-Z0-9]+', '-', 'g'))
    WHERE slug IS NULL OR slug = ''
  `.execute(db);

  await sql`
    UPDATE attribute_types SET slug = 'attribute-' || id::text
    WHERE slug IS NULL OR slug = ''
  `.execute(db);

  await sql`ALTER TABLE attribute_types ALTER COLUMN slug SET NOT NULL`.execute(db);

  // Normalize legacy data_type values
  await sql`
    UPDATE attribute_types SET data_type = 'text' WHERE data_type = 'string'
  `.execute(db);

  await db.schema
    .createIndex('idx_attribute_types_tenant_slug')
    .ifNotExists()
    .on('attribute_types')
    .columns(['tenant_id', 'slug'])
    .unique()
    .execute();

  // =========================================================================
  // PHASE 1 — PRODUCT ATTRIBUTES (product-level EAV)
  // =========================================================================

  await db.schema
    .createTable('product_attributes')
    .ifNotExists()
    .addColumn('id', 'serial', (col) => col.primaryKey())
    .addColumn('tenant_id', 'integer', (col) =>
      col.notNull().references('tenants.id').onDelete('cascade'),
    )
    .addColumn('product_id', 'integer', (col) =>
      col.notNull().references('products.id').onDelete('cascade'),
    )
    .addColumn('attribute_type_id', 'integer', (col) =>
      col.notNull().references('attribute_types.id'),
    )
    .addColumn('attribute_value_id', 'integer', (col) =>
      col.references('attribute_values.id'),
    )
    .addColumn('value_string', 'varchar(500)')
    .addColumn('value_number', 'numeric(15, 4)')
    .addColumn('value_boolean', 'boolean')
    .addColumn('value_text', 'text')
    .addColumn('created_at', 'timestamp', (col) =>
      col.defaultTo(sql`CURRENT_TIMESTAMP`).notNull(),
    )
    .addColumn('updated_at', 'timestamp', (col) =>
      col.defaultTo(sql`CURRENT_TIMESTAMP`).notNull(),
    )
    .addUniqueConstraint('product_attributes_product_type_key', [
      'product_id',
      'attribute_type_id',
    ])
    .execute();

  await db.schema
    .createIndex('idx_product_attributes_tenant_product')
    .ifNotExists()
    .on('product_attributes')
    .columns(['tenant_id', 'product_id'])
    .execute();

  console.log('✓ Phase 0 + Phase 1 migration completed');
}

export async function down(db: Kysely<any>): Promise<void> {
  await db.schema.dropIndex('idx_product_attributes_tenant_product').ifExists().execute();
  await db.schema.dropTable('product_attributes').ifExists().execute();
  await db.schema.dropIndex('idx_attribute_types_tenant_slug').ifExists().execute();

  await db.schema
    .alterTable('attribute_types')
    .dropColumn('slug')
    .dropColumn('is_required')
    .dropColumn('creates_variants')
    .dropColumn('min_value')
    .dropColumn('max_value')
    .execute();
}
