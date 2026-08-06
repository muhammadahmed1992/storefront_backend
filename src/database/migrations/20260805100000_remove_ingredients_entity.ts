import { Kysely, sql } from 'kysely';

/**
 * Migrate product ingredients from normalized tables to a product attribute,
 * then remove the Ingredients entity from the schema.
 */
export async function up(db: Kysely<any>): Promise<void> {
  const ingredientsTable = await sql<{ exists: boolean }>`
    SELECT EXISTS (
      SELECT 1
      FROM information_schema.tables
      WHERE table_schema = 'public'
        AND table_name = 'ingredients'
    ) AS exists
  `.execute(db);

  if (!ingredientsTable.rows[0]?.exists) {
    return;
  }

  await sql`
    INSERT INTO attribute_types (
      tenant_id,
      name,
      slug,
      display_name,
      data_type,
      creates_variants,
      is_searchable,
      is_filterable,
      is_required
    )
    SELECT DISTINCT
      i.tenant_id,
      'Ingredients',
      'ingredients',
      'Ingredients',
      'textarea',
      false,
      true,
      false,
      false
    FROM ingredients i
    WHERE NOT EXISTS (
      SELECT 1
      FROM attribute_types at
      WHERE at.tenant_id = i.tenant_id
        AND at.slug = 'ingredients'
    )
  `.execute(db);

  await sql`
    INSERT INTO product_attributes (
      tenant_id,
      product_id,
      attribute_type_id,
      value_text,
      created_at,
      updated_at
    )
    SELECT
      p.tenant_id,
      pi.product_id,
      at.id,
      string_agg(
        CASE
          WHEN pi.concentration IS NOT NULL
            AND pi.concentration <> ''
            AND pi.concentration <> i.name
          THEN i.name || ' (' || pi.concentration || ')'
          ELSE COALESCE(NULLIF(pi.concentration, ''), i.name)
        END,
        E'\n'
        ORDER BY COALESCE(pi.display_order, 999999), i.name
      ),
      CURRENT_TIMESTAMP,
      CURRENT_TIMESTAMP
    FROM product_ingredients pi
    INNER JOIN products p ON p.id = pi.product_id
    INNER JOIN ingredients i ON i.id = pi.ingredient_id
    INNER JOIN attribute_types at
      ON at.tenant_id = p.tenant_id
      AND at.slug = 'ingredients'
    GROUP BY p.tenant_id, pi.product_id, at.id
    ON CONFLICT (product_id, attribute_type_id)
    DO UPDATE SET
      value_text = EXCLUDED.value_text,
      updated_at = CURRENT_TIMESTAMP
  `.execute(db);

  await sql`
    DELETE FROM tenant_features tf
    USING platform_features pf
    WHERE tf.feature_id = pf.id
      AND pf.slug = 'product_ingredients'
  `.execute(db);

  await sql`
    DELETE FROM platform_features
    WHERE slug = 'product_ingredients'
  `.execute(db);

  await db.schema.dropTable('product_ingredients').ifExists().execute();
  await db.schema.dropTable('ingredients').ifExists().execute();
}

export async function down(db: Kysely<any>): Promise<void> {
  await db.schema
    .createTable('ingredients')
    .ifNotExists()
    .addColumn('id', 'serial', (col) => col.primaryKey())
    .addColumn('tenant_id', 'integer', (col) =>
      col.notNull().references('tenants.id').onDelete('cascade'),
    )
    .addColumn('name', 'varchar(255)', (col) => col.notNull())
    .addColumn('slug', 'varchar(255)', (col) => col.notNull())
    .addColumn('description', 'text')
    .addColumn('concentration_type', 'varchar(50)')
    .addColumn('created_at', 'timestamp', (col) =>
      col.defaultTo(sql`CURRENT_TIMESTAMP`).notNull(),
    )
    .addUniqueConstraint('ingredients_tenant_name_key', ['tenant_id', 'name'])
    .addUniqueConstraint('ingredients_tenant_slug_key', ['tenant_id', 'slug'])
    .execute();

  await db.schema
    .createTable('product_ingredients')
    .ifNotExists()
    .addColumn('id', 'serial', (col) => col.primaryKey())
    .addColumn('product_id', 'integer', (col) =>
      col.notNull().references('products.id').onDelete('cascade'),
    )
    .addColumn('ingredient_id', 'integer', (col) =>
      col.notNull().references('ingredients.id'),
    )
    .addColumn('concentration', 'varchar(255)')
    .addColumn('display_order', 'integer')
    .addColumn('created_at', 'timestamp', (col) =>
      col.defaultTo(sql`CURRENT_TIMESTAMP`).notNull(),
    )
    .addUniqueConstraint('product_ingredients_product_ingredient_key', [
      'product_id',
      'ingredient_id',
    ])
    .execute();
}
