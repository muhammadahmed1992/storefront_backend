import { Kysely, sql } from 'kysely';

/**
 * Replace full UNIQUE constraints with partial indexes so soft-deleted rows
 * do not block re-creation of the same name/slug within a tenant.
 */
export async function up(db: Kysely<any>): Promise<void> {
  // categories
  await sql`ALTER TABLE categories DROP CONSTRAINT IF EXISTS categories_tenant_name_key`.execute(db);
  await sql`ALTER TABLE categories DROP CONSTRAINT IF EXISTS categories_tenant_slug_key`.execute(db);

  await sql`
    CREATE UNIQUE INDEX categories_tenant_name_active_key
    ON categories (tenant_id, name)
    WHERE deleted_at IS NULL
  `.execute(db);

  await sql`
    CREATE UNIQUE INDEX categories_tenant_slug_active_key
    ON categories (tenant_id, slug)
    WHERE deleted_at IS NULL
  `.execute(db);

  // brands
  await sql`ALTER TABLE brands DROP CONSTRAINT IF EXISTS brands_tenant_name_key`.execute(db);
  await sql`ALTER TABLE brands DROP CONSTRAINT IF EXISTS brands_tenant_slug_key`.execute(db);

  await sql`
    CREATE UNIQUE INDEX brands_tenant_name_active_key
    ON brands (tenant_id, name)
    WHERE deleted_at IS NULL
  `.execute(db);

  await sql`
    CREATE UNIQUE INDEX brands_tenant_slug_active_key
    ON brands (tenant_id, slug)
    WHERE deleted_at IS NULL
  `.execute(db);

  // products
  await sql`ALTER TABLE products DROP CONSTRAINT IF EXISTS products_tenant_sku_key`.execute(db);
  await sql`ALTER TABLE products DROP CONSTRAINT IF EXISTS products_tenant_slug_key`.execute(db);

  await sql`
    CREATE UNIQUE INDEX products_tenant_sku_active_key
    ON products (tenant_id, sku)
    WHERE deleted_at IS NULL
  `.execute(db);

  await sql`
    CREATE UNIQUE INDEX products_tenant_slug_active_key
    ON products (tenant_id, slug)
    WHERE deleted_at IS NULL
  `.execute(db);
}

export async function down(db: Kysely<any>): Promise<void> {
  await sql`DROP INDEX IF EXISTS products_tenant_slug_active_key`.execute(db);
  await sql`DROP INDEX IF EXISTS products_tenant_sku_active_key`.execute(db);
  await sql`DROP INDEX IF EXISTS brands_tenant_slug_active_key`.execute(db);
  await sql`DROP INDEX IF EXISTS brands_tenant_name_active_key`.execute(db);
  await sql`DROP INDEX IF EXISTS categories_tenant_slug_active_key`.execute(db);
  await sql`DROP INDEX IF EXISTS categories_tenant_name_active_key`.execute(db);

  await db.schema
    .alterTable('categories')
    .addUniqueConstraint('categories_tenant_name_key', ['tenant_id', 'name'])
    .execute();

  await db.schema
    .alterTable('categories')
    .addUniqueConstraint('categories_tenant_slug_key', ['tenant_id', 'slug'])
    .execute();

  await db.schema
    .alterTable('brands')
    .addUniqueConstraint('brands_tenant_name_key', ['tenant_id', 'name'])
    .execute();

  await db.schema
    .alterTable('brands')
    .addUniqueConstraint('brands_tenant_slug_key', ['tenant_id', 'slug'])
    .execute();

  await db.schema
    .alterTable('products')
    .addUniqueConstraint('products_tenant_sku_key', ['tenant_id', 'sku'])
    .execute();

  await db.schema
    .alterTable('products')
    .addUniqueConstraint('products_tenant_slug_key', ['tenant_id', 'slug'])
    .execute();
}
