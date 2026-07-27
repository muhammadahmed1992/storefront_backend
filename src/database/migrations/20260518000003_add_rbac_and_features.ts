import { Kysely, sql } from 'kysely';

export async function up(db: Kysely<any>): Promise<void> {
  // =========================================================================
  // 1. MODIFY USERS TABLE FOR MULTI-TENANT AND SUPER ADMIN SUPPORT
  // =========================================================================

  // Check if tenant_id column exists, if not add it
  const { rows } = await sql<{ exists: boolean }>`
    SELECT EXISTS (
      SELECT 1 FROM information_schema.columns 
      WHERE table_name = 'users' AND column_name = 'tenant_id'
    ) as exists
  `.execute(db);

  if (!rows[0].exists) {
    console.log('Adding tenant_id column to users table...');
    
    // Add tenant_id column (nullable initially)
    await db.schema
      .alterTable('users')
      .addColumn('tenant_id', 'integer', (col) => col.references('tenants.id').onDelete('cascade'))
      .execute();

    // Set tenant_id to 1 for all existing users (assuming tenant with id=1 exists)
    await sql`UPDATE users SET tenant_id = 1 WHERE tenant_id IS NULL`.execute(db);
    
    console.log('✓ tenant_id column added to users table');
  }

  // Check if is_platform_admin column exists
  const { rows: adminRows } = await sql<{ exists: boolean }>`
    SELECT EXISTS (
      SELECT 1 FROM information_schema.columns 
      WHERE table_name = 'users' AND column_name = 'is_platform_admin'
    ) as exists
  `.execute(db);

  if (!adminRows[0].exists) {
    console.log('Adding is_platform_admin column to users table...');
    
    // Add platform admin flag
    await db.schema
      .alterTable('users')
      .addColumn('is_platform_admin', 'boolean', (col) => col.defaultTo(false).notNull())
      .execute();

    // Create index for platform admin queries
    await sql`CREATE INDEX idx_users_platform_admin ON users(is_platform_admin) WHERE is_platform_admin = true`.execute(db);
    
    console.log('✓ is_platform_admin column added to users table');
  }

  // Now tenant_id can remain nullable for super admins (we won't enforce NOT NULL)

  // =========================================================================
  // 2. PLATFORM FEATURES TABLE
  // =========================================================================

  await db.schema
    .createTable('platform_features')
    .ifNotExists()
    .addColumn('id', 'serial', (col) => col.primaryKey())
    .addColumn('name', 'varchar(100)', (col) => col.notNull().unique())
    .addColumn('slug', 'varchar(100)', (col) => col.notNull().unique())
    .addColumn('description', 'text')
    .addColumn('is_active', 'boolean', (col) => col.defaultTo(true).notNull())
    .addColumn('created_at', 'timestamp', (col) => col.defaultTo(sql`CURRENT_TIMESTAMP`).notNull())
    .execute();

  // =========================================================================
  // 3. TENANT FEATURES TABLE (Feature Flags per Tenant)
  // =========================================================================

  await db.schema
    .createTable('tenant_features')
    .ifNotExists()
    .addColumn('id', 'serial', (col) => col.primaryKey())
    .addColumn('tenant_id', 'integer', (col) => col.notNull().references('tenants.id').onDelete('cascade'))
    .addColumn('feature_id', 'integer', (col) => col.notNull().references('platform_features.id').onDelete('cascade'))
    .addColumn('is_enabled', 'boolean', (col) => col.defaultTo(false).notNull())
    .addColumn('configuration_json', 'jsonb', (col) => col.defaultTo('{}').notNull())
    .addColumn('enabled_at', 'timestamp')
    .addColumn('enabled_by', 'integer', (col) => col.references('users.id'))
    .addColumn('created_at', 'timestamp', (col) => col.defaultTo(sql`CURRENT_TIMESTAMP`).notNull())
    .addColumn('updated_at', 'timestamp', (col) => col.defaultTo(sql`CURRENT_TIMESTAMP`).notNull())
    .addUniqueConstraint('tenant_features_tenant_feature_key', ['tenant_id', 'feature_id'])
    .execute();

  // Create indexes for performance
  await db.schema
    .createIndex('idx_tenant_features_tenant')
    .on('tenant_features')
    .column('tenant_id')
    .execute();

  await db.schema
    .createIndex('idx_tenant_features_enabled')
    .on('tenant_features')
    .columns(['tenant_id', 'is_enabled'])
    .execute();

  // =========================================================================
  // 4. SEED PLATFORM FEATURES
  // =========================================================================

  await db
    .insertInto('platform_features')
    .values([
      {
        name: 'Discounts',
        slug: 'discounts',
        description: 'Enable discount system for products and orders',
        is_active: true,
      },
      {
        name: 'Promotions',
        slug: 'promotions',
        description: 'Enable promo code system for promotional offers',
        is_active: true,
      },
      {
        name: 'Campaigns',
        slug: 'campaigns',
        description: 'Enable marketing campaigns and promotional banners',
        is_active: true,
      },
      {
        name: 'Product Ingredients',
        slug: 'product_ingredients',
        description: 'Enable ingredient tracking and display for products',
        is_active: true,
      },
      {
        name: 'Product Specifications',
        slug: 'product_specifications',
        description: 'Enable detailed product specifications and features',
        is_active: true,
      },
      {
        name: 'Reviews & Ratings',
        slug: 'reviews_ratings',
        description: 'Enable customer reviews and product ratings',
        is_active: true,
      },
      {
        name: 'Wishlist',
        slug: 'wishlist',
        description: 'Enable customer wishlist functionality',
        is_active: true,
      },
      {
        name: 'Advanced Analytics',
        slug: 'advanced_analytics',
        description: 'Enable detailed analytics and reporting dashboard',
        is_active: true,
      },
    ])
    .execute();

  console.log('✓ RBAC migration completed successfully');
}

export async function down(db: Kysely<any>): Promise<void> {
  // Drop indexes
  await db.schema.dropIndex('idx_tenant_features_enabled').ifExists().execute();
  await db.schema.dropIndex('idx_tenant_features_tenant').ifExists().execute();
  await sql`DROP INDEX IF EXISTS idx_users_platform_admin`.execute(db);

  // Drop tables
  await db.schema.dropTable('tenant_features').ifExists().execute();
  await db.schema.dropTable('platform_features').ifExists().execute();

  // Revert users table changes
  await db.schema
    .alterTable('users')
    .dropColumn('is_platform_admin')
    .execute();

  // Note: Cannot easily revert tenant_id to NOT NULL without data migration
  console.log('⚠️  Warning: tenant_id column in users table remains nullable');
}
