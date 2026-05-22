import { Kysely, sql } from 'kysely';
import { columnExists, indexExists } from './migration-utils';

/**
 * =========================================================
 * MIGRATION UP
 * =========================================================
 */

export async function up(db: Kysely<any>): Promise<void> {
  const trx = db;
    // =========================================================
    // 1. USERS TABLE MODIFICATIONS
    // =========================================================

    if (!(await columnExists(trx, 'users', 'tenant_id'))) {
      await trx.schema
        .alterTable('users')
        .addColumn('tenant_id', 'integer', (col) =>
          col.references('tenants.id').onDelete('cascade')
        )
        .execute();

      await sql`
        UPDATE users 
        SET tenant_id = 1 
        WHERE tenant_id IS NULL
      `.execute(trx);
    }

    if (!(await columnExists(trx, 'users', 'is_platform_admin'))) {
      await trx.schema
        .alterTable('users')
        .addColumn('is_platform_admin', 'boolean', (col) =>
          col.defaultTo(false).notNull()
        )
        .execute();

      if (!(await indexExists(trx, 'idx_users_platform_admin'))) {
        await trx.schema
          .createIndex('idx_users_platform_admin')
          .on('users')
          .column('is_platform_admin')
          .execute();
      }
    }

    // =========================================================
    // 2. PLATFORM FEATURES
    // =========================================================

    await trx.schema
      .createTable('platform_features')
      .ifNotExists()
      .addColumn('id', 'serial', (col) => col.primaryKey())
      .addColumn('name', 'varchar(100)', (col) => col.notNull())
      .addColumn('slug', 'varchar(100)', (col) => col.notNull())
      .addColumn('description', 'text')
      .addColumn('is_active', 'boolean', (col) => col.defaultTo(true).notNull())
      .addColumn('created_at', 'timestamp', (col) =>
        col.defaultTo(sql`CURRENT_TIMESTAMP`).notNull()
      )
      .execute();

    // safe unique constraints
    await sql`
      DO $$ BEGIN
        ALTER TABLE platform_features ADD CONSTRAINT platform_features_name_key UNIQUE (name);
      EXCEPTION WHEN duplicate_object THEN NULL;
      END $$;
    `.execute(trx);

    await sql`
      DO $$ BEGIN
        ALTER TABLE platform_features ADD CONSTRAINT platform_features_slug_key UNIQUE (slug);
      EXCEPTION WHEN duplicate_object THEN NULL;
      END $$;
    `.execute(trx);

    // =========================================================
    // 3. TENANT FEATURES
    // =========================================================

    await trx.schema
      .createTable('tenant_features')
      .ifNotExists()
      .addColumn('id', 'serial', (col) => col.primaryKey())
      .addColumn('tenant_id', 'integer', (col) => col.notNull())
      .addColumn('feature_id', 'integer', (col) => col.notNull())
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
      .execute();

    await sql`
      DO $$ BEGIN
        ALTER TABLE tenant_features 
        ADD CONSTRAINT tenant_features_tenant_feature_key 
        UNIQUE (tenant_id, feature_id);
      EXCEPTION WHEN duplicate_object THEN NULL;
      END $$;
    `.execute(trx);

    // =========================================================
    // INDEXES (SAFE)
    // =========================================================

    if (!(await indexExists(trx, 'idx_tenant_features_tenant'))) {
      await trx.schema
        .createIndex('idx_tenant_features_tenant')
        .on('tenant_features')
        .column('tenant_id')
        .execute();
    }

    if (!(await indexExists(trx, 'idx_tenant_features_enabled'))) {
      await trx.schema
        .createIndex('idx_tenant_features_enabled')
        .on('tenant_features')
        .columns(['tenant_id', 'is_enabled'])
        .execute();
    }

    // =========================================================
    // 4. SEED PLATFORM FEATURES (IDEMPOTENT)
    // =========================================================

    const existing = await trx
      .selectFrom('platform_features')
      .select('slug')
      .execute();

    const existingSlugs = new Set(existing.map((x) => x.slug));

    const seed = [
      {
        name: 'Discounts',
        slug: 'discounts',
        description: 'Enable discount system for products and orders',
      },
      {
        name: 'Coupons',
        slug: 'coupons',
        description: 'Enable coupon code system for promotional offers',
      },
      {
        name: 'Campaigns',
        slug: 'campaigns',
        description: 'Enable marketing campaigns and promotional banners',
      },
      {
        name: 'Product Ingredients',
        slug: 'product_ingredients',
        description: 'Enable ingredient tracking and display for products',
      },
      {
        name: 'Product Specifications',
        slug: 'product_specifications',
        description: 'Enable detailed product specifications and features',
      },
      {
        name: 'Reviews & Ratings',
        slug: 'reviews_ratings',
        description: 'Enable customer reviews and product ratings',
      },
      {
        name: 'Wishlist',
        slug: 'wishlist',
        description: 'Enable customer wishlist functionality',
      },
      {
        name: 'Advanced Analytics',
        slug: 'advanced_analytics',
        description: 'Enable detailed analytics and reporting dashboard',
      },
    ];

    const toInsert = seed.filter((f) => !existingSlugs.has(f.slug));

    if (toInsert.length > 0) {
      await trx.insertInto('platform_features').values(toInsert).execute();
    }
}

/**
 * =========================================================
 * MIGRATION DOWN
 * =========================================================
 */

export async function down(db: Kysely<any>): Promise<void> {
  const trx = db;

  await trx.schema.dropTable('tenant_features').ifExists().execute();
  await trx.schema.dropTable('platform_features').ifExists().execute();

  if (await columnExists(trx, 'users', 'is_platform_admin')) {
    await trx.schema
      .alterTable('users')
      .dropColumn('is_platform_admin')
      .execute();
  }
}
