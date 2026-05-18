import { Kysely, sql } from 'kysely';

export async function up(db: Kysely<any>): Promise<void> {
  // =========================================================================
  // 1. GLOBAL SYSTEM TABLES
  // =========================================================================

  // Tenants Table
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

  // User Roles Table
  await db.schema
    .createTable('user_roles')
    .ifNotExists()
    .addColumn('id', 'serial', (col) => col.primaryKey())
    .addColumn('name', 'varchar(100)', (col) => col.notNull().unique())
    .addColumn('created_at', 'timestamptz', (col) => col.defaultTo(sql`CURRENT_TIMESTAMP`))
    .addColumn('updated_at', 'timestamptz', (col) => col.defaultTo(sql`CURRENT_TIMESTAMP`))
    .execute();

  // OAuth Providers Table
  await db.schema
    .createTable('oauth_providers')
    .ifNotExists()
    .addColumn('id', 'serial', (col) => col.primaryKey())
    .addColumn('name', 'varchar(100)', (col) => col.notNull().unique())
    .addColumn('created_at', 'timestamptz', (col) => col.defaultTo(sql`CURRENT_TIMESTAMP`))
    .addColumn('updated_at', 'timestamptz', (col) => col.defaultTo(sql`CURRENT_TIMESTAMP`))
    .execute();

  // Order Status Table
  await db.schema
    .createTable('order_status')
    .ifNotExists()
    .addColumn('id', 'serial', (col) => col.primaryKey())
    .addColumn('status', 'varchar(15)', (col) => col.notNull())
    .addColumn('created_at', 'timestamp', (col) => col.defaultTo(sql`CURRENT_TIMESTAMP`))
    .addColumn('updated_at', 'timestamp', (col) => col.defaultTo(sql`CURRENT_TIMESTAMP`))
    .execute();

  // Currency Table
  await db.schema
    .createTable('currency')
    .ifNotExists()
    .addColumn('id', 'serial', (col) => col.primaryKey())
    .addColumn('code', 'varchar(3)', (col) => col.defaultTo('PKR'))
    .addColumn('created_at', 'timestamp', (col) => col.defaultTo(sql`CURRENT_TIMESTAMP`))
    .addColumn('updated_at', 'timestamp', (col) => col.defaultTo(sql`CURRENT_TIMESTAMP`))
    .execute();

  // =========================================================================
  // 2. CORE TENANT-ISOLATED TABLES
  // =========================================================================

  // Users Table
  await db.schema
    .createTable('users')
    .ifNotExists()
    .addColumn('id', 'serial', (col) => col.primaryKey())
    .addColumn('tenant_id', 'integer', (col) => col.notNull().references('tenants.id').onDelete('cascade'))
    .addColumn('email', 'varchar(255)', (col) => col.notNull())
    .addColumn('password_hash', 'varchar(255)')
    .addColumn('first_name', 'varchar(100)')
    .addColumn('last_name', 'varchar(100)')
    .addColumn('phone', 'varchar(20)')
    .addColumn('role_id', 'integer', (col) => col.notNull().defaultTo(1).references('user_roles.id'))
    .addColumn('oauth_provider_id', 'integer', (col) => col.references('oauth_providers.id'))
    .addColumn('oauth_id', 'varchar(255)')
    .addColumn('is_active', 'boolean', (col) => col.defaultTo(true))
    .addColumn('created_at', 'timestamptz', (col) => col.defaultTo(sql`CURRENT_TIMESTAMP`))
    .addColumn('updated_at', 'timestamptz', (col) => col.defaultTo(sql`CURRENT_TIMESTAMP`))
    .addUniqueConstraint('users_tenant_email_key', ['tenant_id', 'email'])
    .addUniqueConstraint('users_oauth_provider_id_oauth_id_key', ['oauth_provider_id', 'oauth_id'])
    .execute();

  // Addresses Table
  await db.schema
    .createTable('addresses')
    .ifNotExists()
    .addColumn('id', 'serial', (col) => col.primaryKey())
    .addColumn('tenant_id', 'integer', (col) => col.notNull().references('tenants.id').onDelete('cascade'))
    .addColumn('user_id', 'integer', (col) => col.notNull().references('users.id').onDelete('cascade'))
    .addColumn('street', 'varchar(255)')
    .addColumn('city', 'varchar(100)')
    .addColumn('state', 'varchar(100)')
    .addColumn('postal_code', 'varchar(20)')
    .addColumn('country', 'varchar(100)')
    .addColumn('is_default', 'boolean', (col) => col.defaultTo(false))
    .addColumn('created_at', 'timestamp', (col) => col.defaultTo(sql`CURRENT_TIMESTAMP`))
    .addColumn('updated_at', 'timestamp', (col) => col.defaultTo(sql`CURRENT_TIMESTAMP`))
    .execute();

  // App Settings Table (Composite Primary Key Defined Directly)
  await db.schema
    .createTable('app_settings')
    .ifNotExists()
    .addColumn('tenant_id', 'integer', (col) => col.notNull().references('tenants.id').onDelete('cascade'))
    .addColumn('key', 'text', (col) => col.notNull())
    .addColumn('value_json', 'jsonb', (col) => col.notNull().defaultTo('[]'))
    .addColumn('updated_at', 'timestamptz', (col) => col.notNull().defaultTo(sql`now()`))
    .addPrimaryKeyConstraint('app_settings_pkey', ['tenant_id', 'key'])
    .execute();

  // Categories Table
  await db.schema
    .createTable('categories')
    .ifNotExists()
    .addColumn('id', 'serial', (col) => col.primaryKey())
    .addColumn('tenant_id', 'integer', (col) => col.notNull().references('tenants.id').onDelete('cascade'))
    .addColumn('name', 'varchar(100)', (col) => col.notNull())
    .addColumn('slug', 'varchar(100)')
    .addColumn('description', 'text')
    .addColumn('image_url', 'varchar(500)')
    .addColumn('parent_id', 'integer', (col) => col.references('categories.id'))
    .addColumn('display_order', 'integer')
    .addColumn('is_active', 'boolean', (col) => col.defaultTo(true))
    .addColumn('created_at', 'timestamp', (col) => col.defaultTo(sql`CURRENT_TIMESTAMP`))
    .addColumn('updated_at', 'timestamp', (col) => col.defaultTo(sql`CURRENT_TIMESTAMP`))
    .addColumn('deleted_at', 'timestamp')
    .addUniqueConstraint('categories_tenant_name_key', ['tenant_id', 'name'])
    .addUniqueConstraint('categories_tenant_slug_key', ['tenant_id', 'slug'])
    .execute();

  // Brands Table
  await db.schema
    .createTable('brands')
    .ifNotExists()
    .addColumn('id', 'serial', (col) => col.primaryKey())
    .addColumn('tenant_id', 'integer', (col) => col.notNull().references('tenants.id').onDelete('cascade'))
    .addColumn('name', 'varchar(100)', (col) => col.notNull())
    .addColumn('slug', 'varchar(100)')
    .addColumn('description', 'text')
    .addColumn('logo_url', 'varchar(500)')
    .addColumn('created_at', 'timestamp', (col) => col.defaultTo(sql`CURRENT_TIMESTAMP`))
    .addColumn('deleted_at', 'timestamp')
    .addUniqueConstraint('brands_tenant_name_key', ['tenant_id', 'name'])
    .addUniqueConstraint('brands_tenant_slug_key', ['tenant_id', 'slug'])
    .execute();

  // Category Brands Link Table
  await db.schema
    .createTable('category_brands')
    .ifNotExists()
    .addColumn('tenant_id', 'integer', (col) => col.notNull().references('tenants.id').onDelete('cascade'))
    .addColumn('category_id', 'integer', (col) => col.notNull().references('categories.id').onDelete('cascade'))
    .addColumn('brand_id', 'integer', (col) => col.notNull().references('brands.id').onDelete('cascade'))
    .addColumn('created_at', 'timestamptz', (col) => col.defaultTo(sql`CURRENT_TIMESTAMP`))
    .addPrimaryKeyConstraint('category_brands_pkey', ['category_id', 'brand_id'])
    .execute();

  // Attribute Types Table
  await db.schema
    .createTable('attribute_types')
    .ifNotExists()
    .addColumn('id', 'serial', (col) => col.primaryKey())
    .addColumn('tenant_id', 'integer', (col) => col.notNull().references('tenants.id').onDelete('cascade'))
    .addColumn('name', 'varchar(100)', (col) => col.notNull())
    .addColumn('data_type', 'varchar(50)', (col) => col.notNull())
    .addColumn('category_id', 'integer', (col) => col.references('categories.id'))
    .addColumn('is_searchable', 'boolean', (col) => col.defaultTo(true))
    .addColumn('is_filterable', 'boolean', (col) => col.defaultTo(true))
    .addColumn('created_at', 'timestamp', (col) => col.defaultTo(sql`CURRENT_TIMESTAMP`))
    .addColumn('display_name', 'varchar(100)', (col) => col.notNull())
    .addColumn('min_length', 'integer')
    .addColumn('max_length', 'integer')
    .execute();

  // Attribute Values Table
  await db.schema
    .createTable('attribute_values')
    .ifNotExists()
    .addColumn('id', 'serial', (col) => col.primaryKey())
    .addColumn('tenant_id', 'integer', (col) => col.notNull().references('tenants.id').onDelete('cascade'))
    .addColumn('attribute_type_id', 'integer', (col) => col.notNull().references('attribute_types.id').onDelete('cascade'))
    .addColumn('value', 'varchar(255)', (col) => col.notNull())
    .addColumn('display_name', 'varchar(255)')
    .addColumn('display_order', 'integer')
    .addColumn('created_at', 'timestamp', (col) => col.defaultTo(sql`CURRENT_TIMESTAMP`))
    .addUniqueConstraint('attribute_values_type_value_key', ['attribute_type_id', 'value'])
    .execute();

  // Ingredients Table
  await db.schema
    .createTable('ingredients')
    .ifNotExists()
    .addColumn('id', 'serial', (col) => col.primaryKey())
    .addColumn('tenant_id', 'integer', (col) => col.notNull().references('tenants.id').onDelete('cascade'))
    .addColumn('name', 'varchar(100)', (col) => col.notNull())
    .addColumn('slug', 'varchar(100)')
    .addColumn('description', 'text')
    .addColumn('concentration_type', 'varchar(50)')
    .addColumn('created_at', 'timestamp', (col) => col.defaultTo(sql`CURRENT_TIMESTAMP`))
    .addUniqueConstraint('ingredients_tenant_name_key', ['tenant_id', 'name'])
    .addUniqueConstraint('ingredients_tenant_slug_key', ['tenant_id', 'slug'])
    .execute();

  // Products Table
  await db.schema
    .createTable('products')
    .ifNotExists()
    .addColumn('id', 'serial', (col) => col.primaryKey())
    .addColumn('tenant_id', 'integer', (col) => col.notNull().references('tenants.id').onDelete('cascade'))
    .addColumn('sku', 'varchar(100)')
    .addColumn('name', 'varchar(255)', (col) => col.notNull())
    .addColumn('slug', 'varchar(255)')
    .addColumn('description', 'text')
    .addColumn('category_id', 'integer', (col) => col.notNull().references('categories.id'))
    .addColumn('brand_id', 'integer', (col) => col.notNull().references('brands.id'))
    .addColumn('is_active', 'boolean', (col) => col.defaultTo(true))
    .addColumn('created_at', 'timestamp', (col) => col.defaultTo(sql`CURRENT_TIMESTAMP`))
    .addColumn('updated_at', 'timestamp', (col) => col.defaultTo(sql`CURRENT_TIMESTAMP`))
    .addColumn('deleted_at', 'timestamp')
    .addColumn('show_mrp', 'boolean', (col) => col.notNull().defaultTo(false))
    .addColumn('discount_enabled', 'boolean', (col) => col.notNull().defaultTo(false))
    .addUniqueConstraint('products_tenant_sku_key', ['tenant_id', 'sku'])
    .addUniqueConstraint('products_tenant_slug_key', ['tenant_id', 'slug'])
    .execute();

  // Product Variants Table
  await db.schema
    .createTable('product_variants')
    .ifNotExists()
    .addColumn('id', 'serial', (col) => col.primaryKey())
    .addColumn('tenant_id', 'integer', (col) => col.notNull().references('tenants.id').onDelete('cascade'))
    .addColumn('product_id', 'integer', (col) => col.notNull().references('products.id').onDelete('cascade'))
    .addColumn('sku', 'varchar(100)', (col) => col.notNull())
    .addColumn('selling_price', 'numeric(10, 2)', (col) => col.notNull())
    .addColumn('stock_quantity', 'integer', (col) => col.defaultTo(0))
    .addColumn('is_active', 'boolean', (col) => col.defaultTo(true))
    .addColumn('created_at', 'timestamp', (col) => col.defaultTo(sql`CURRENT_TIMESTAMP`))
    .addColumn('trade_price', 'numeric(10, 2)')
    .addUniqueConstraint('product_variants_tenant_sku_key', ['tenant_id', 'sku'])
    .execute();

  // Product Images Table
  await db.schema
    .createTable('product_images')
    .ifNotExists()
    .addColumn('id', 'serial', (col) => col.primaryKey())
    .addColumn('product_id', 'integer', (col) => col.notNull().references('products.id').onDelete('cascade'))
    .addColumn('image_url', 'varchar(500)', (col) => col.notNull())
    .addColumn('alt_text', 'varchar(255)')
    .addColumn('is_primary', 'boolean', (col) => col.defaultTo(false))
    .addColumn('display_order', 'integer')
    .addColumn('created_at', 'timestamp', (col) => col.defaultTo(sql`CURRENT_TIMESTAMP`))
    .execute();

  // Product Ingredients Table
  await db.schema
    .createTable('product_ingredients')
    .ifNotExists()
    .addColumn('id', 'serial', (col) => col.primaryKey())
    .addColumn('product_id', 'integer', (col) => col.notNull().references('products.id').onDelete('cascade'))
    .addColumn('ingredient_id', 'integer', (col) => col.notNull().references('ingredients.id'))
    .addColumn('concentration', 'varchar(50)')
    .addColumn('display_order', 'integer')
    .addColumn('created_at', 'timestamp', (col) => col.defaultTo(sql`CURRENT_TIMESTAMP`))
    .addUniqueConstraint('product_ingredients_product_ingredient_key', ['product_id', 'ingredient_id'])
    .execute();

  // Product Variant Attribute Values Table
  await db.schema
    .createTable('product_variant_attribute_values')
    .ifNotExists()
    .addColumn('id', 'serial', (col) => col.primaryKey())
    .addColumn('product_id', 'integer', (col) => col.notNull().references('products.id').onDelete('cascade'))
    .addColumn('variant_id', 'integer', (col) => col.notNull().references('product_variants.id').onDelete('cascade'))
    .addColumn('attribute_type_id', 'integer', (col) => col.notNull().references('attribute_types.id'))
    .addColumn('attribute_value_id', 'integer', (col) => col.references('attribute_values.id'))
    .addColumn('value_string', 'varchar(500)')
    .addColumn('value_number', 'numeric(15, 4)')
    .addColumn('value_boolean', 'boolean')
    .addColumn('value_text', 'text')
    .addColumn('created_at', 'timestamp', (col) => col.defaultTo(sql`CURRENT_TIMESTAMP`))
    .addColumn('updated_at', 'timestamp', (col) => col.defaultTo(sql`CURRENT_TIMESTAMP`))
    .addUniqueConstraint('uq_variant_attribute', ['variant_id', 'attribute_type_id'])
    .execute();

  // Cart Items Table
  await db.schema
    .createTable('cart_items')
    .ifNotExists()
    .addColumn('id', 'serial', (col) => col.primaryKey())
    .addColumn('tenant_id', 'integer', (col) => col.notNull().references('tenants.id').onDelete('cascade'))
    .addColumn('user_id', 'integer', (col) => col.notNull().references('users.id').onDelete('cascade'))
    .addColumn('product_id', 'integer', (col) => col.notNull().references('products.id').onDelete('cascade'))
    .addColumn('quantity', 'integer', (col) => col.notNull().defaultTo(1))
    .addColumn('added_at', 'timestamp', (col) => col.defaultTo(sql`CURRENT_TIMESTAMP`))
    .addColumn('updated_at', 'timestamp', (col) => col.defaultTo(sql`CURRENT_TIMESTAMP`))
    .addColumn('variant_id', 'integer', (col) => col.references('product_variants.id').onDelete('cascade'))
    .addUniqueConstraint('cart_items_unique', ['user_id', 'product_id', 'variant_id'])
    .execute();

  // Orders Table
  await db.schema
    .createTable('orders')
    .ifNotExists()
    .addColumn('id', 'serial', (col) => col.primaryKey())
    .addColumn('tenant_id', 'integer', (col) => col.notNull().references('tenants.id').onDelete('cascade'))
    .addColumn('order_number', 'varchar(50)', (col) => col.notNull())
    .addColumn('user_id', 'integer', (col) => col.notNull().references('users.id'))
    .addColumn('total_amount', 'numeric(10, 2)', (col) => col.notNull())
    .addColumn('status_id', 'integer', (col) => col.defaultTo(1).references('order_status.id'))
    .addColumn('delivery_address_id', 'integer', (col) => col.notNull().references('addresses.id'))
    .addColumn('billing_address_id', 'integer', (col) => col.references('addresses.id'))
    .addColumn('currency_id', 'integer', (col) => col.notNull().defaultTo(1).references('currency.id'))
    .addColumn('notes', 'text')
    .addColumn('admin_notes', 'text')
    .addColumn('created_at', 'timestamp', (col) => col.defaultTo(sql`CURRENT_TIMESTAMP`))
    .addColumn('updated_at', 'timestamp', (col) => col.defaultTo(sql`CURRENT_TIMESTAMP`))
    .addColumn('confirmed_at', 'timestamp')
    .addColumn('shipped_at', 'timestamp')
    .addColumn('delivered_at', 'timestamp')
    .addUniqueConstraint('orders_tenant_order_number_key', ['tenant_id', 'order_number'])
    .execute();

  // Order Items Table
  await db.schema
    .createTable('order_items')
    .ifNotExists()
    .addColumn('id', 'serial', (col) => col.primaryKey())
    .addColumn('order_id', 'integer', (col) => col.notNull().references('orders.id').onDelete('cascade'))
    .addColumn('product_id', 'integer', (col) => col.notNull().references('products.id'))
    .addColumn('quantity', 'integer', (col) => col.notNull())
    .addColumn('unit_price', 'numeric(10, 2)', (col) => col.notNull())
    .addColumn('tax', 'numeric(10, 2)', (col) => col.defaultTo(0.0))
    .addColumn('created_at', 'timestamp', (col) => col.defaultTo(sql`CURRENT_TIMESTAMP`))
    .addColumn('product_name', 'varchar(255)')
    .addColumn('sku', 'varchar(100)')
    .addColumn('unit_price_snapshot', 'numeric(10, 2)')
    .addColumn('variant_id', 'integer', (col) => col.references('product_variants.id').onDelete('set null'))
    .execute();

  // Promo Codes Table
  await db.schema
    .createTable('promo_codes')
    .ifNotExists()
    .addColumn('id', 'serial', (col) => col.primaryKey())
    .addColumn('tenant_id', 'integer', (col) => col.notNull().references('tenants.id').onDelete('cascade'))
    .addColumn('code', 'varchar(50)', (col) => col.notNull())
    .addColumn('discount_type', 'varchar(20)', (col) => col.notNull().defaultTo('percent'))
    .addColumn('discount_value', 'numeric(10, 2)', (col) => col.notNull())
    .addColumn('min_order_amount', 'numeric(10, 2)', (col) => col.defaultTo(0))
    .addColumn('max_uses', 'integer')
    .addColumn('used_count', 'integer', (col) => col.defaultTo(0))
    .addColumn('valid_from', 'timestamp')
    .addColumn('valid_until', 'timestamp')
    .addColumn('is_active', 'boolean', (col) => col.defaultTo(true))
    .addColumn('created_at', 'timestamp', (col) => col.defaultTo(sql`CURRENT_TIMESTAMP`))
    .addUniqueConstraint('promo_codes_tenant_code_key', ['tenant_id', 'code'])
    .execute();

  // =========================================================================
  // 3. ARCHITECTURAL SEARCH INDEXES
  // =========================================================================
  await db.schema.createIndex('idx_categories_parent').on('categories').column('parent_id').execute();
  await db.schema.createIndex('idx_pvav_attribute_type_id').on('product_variant_attribute_values').column('attribute_type_id').execute();
  await db.schema.createIndex('idx_pvav_product_id').on('product_variant_attribute_values').column('product_id').execute();
  await db.schema.createIndex('idx_pvav_variant_id').on('product_variant_attribute_values').column('variant_id').execute();
}

export async function down(db: Kysely<any>): Promise<void> {
  await db.schema.dropTable('promo_codes').ifExists().execute();
  await db.schema.dropTable('order_items').ifExists().execute();
  await db.schema.dropTable('orders').ifExists().execute();
  await db.schema.dropTable('cart_items').ifExists().execute();
  await db.schema.dropTable('product_variant_attribute_values').ifExists().execute();
  await db.schema.dropTable('product_ingredients').ifExists().execute();
  await db.schema.dropTable('product_images').ifExists().execute();
  await db.schema.dropTable('product_variants').ifExists().execute();
  await db.schema.dropTable('products').ifExists().execute();
  await db.schema.dropTable('ingredients').ifExists().execute();
  await db.schema.dropTable('attribute_values').ifExists().execute();
  await db.schema.dropTable('attribute_types').ifExists().execute();
  await db.schema.dropTable('category_brands').ifExists().execute();
  await db.schema.dropTable('brands').ifExists().execute();
  await db.schema.dropTable('categories').ifExists().execute();
  await db.schema.dropTable('app_settings').ifExists().execute();
  await db.schema.dropTable('addresses').ifExists().execute();
  await db.schema.dropTable('users').ifExists().execute();
  await db.schema.dropTable('currency').ifExists().execute();
  await db.schema.dropTable('order_status').ifExists().execute();
  await db.schema.dropTable('oauth_providers').ifExists().execute();
  await db.schema.dropTable('user_roles').ifExists().execute();
  await db.schema.dropTable('tenants').ifExists().execute();
}