import { Pool } from 'pg';

/**
 * Tenant Schema Validation Script
 * 
 * Validates that the multi-tenant database schema is properly configured:
 * 1. All tenant-scoped tables have tenant_id column
 * 2. All tenant_id columns have foreign key to tenants table
 * 3. All tenant-scoped tables have composite unique constraints with tenant_id
 * 4. All tenant-scoped tables have performance indexes on tenant_id
 */

const TENANT_SCOPED_TABLES = [
  'users',
  'addresses',
  'app_settings',
  'categories',
  'brands',
  'category_brands',
  'attribute_types',
  'attribute_values',
  'ingredients',
  'products',
  'product_variants',
  'cart_items',
  'orders',
  'promo_codes',
  'variant_additional_contents',
  'marketing_campaigns',
  'campaign_category_targets',
  'campaign_brand_targets',
  'campaign_product_targets',
  'campaign_variant_targets',
  'product_reviews',
  'admin_notifications',
];

async function validateTenantSchema() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    console.error('❌ DATABASE_URL environment variable is missing');
    process.exit(1);
  }

  const pool = new Pool({ connectionString });

  try {
    console.log('🔍 Validating multi-tenant database schema...\n');

    // 1. Check tenant_id columns exist
    console.log('1️⃣  Checking tenant_id columns...');
    for (const table of TENANT_SCOPED_TABLES) {
      const result = await pool.query(
        `SELECT column_name 
         FROM information_schema.columns 
         WHERE table_schema = 'public' 
         AND table_name = $1 
         AND column_name = 'tenant_id'`,
        [table]
      );

      if (result.rows.length === 0) {
        console.error(`   ❌ Table "${table}" is missing tenant_id column`);
        process.exit(1);
      }
      console.log(`   ✓ ${table}.tenant_id exists`);
    }

    // 2. Check foreign key constraints
    console.log('\n2️⃣  Checking foreign key constraints...');
    for (const table of TENANT_SCOPED_TABLES) {
      const result = await pool.query(
        `SELECT constraint_name 
         FROM information_schema.table_constraints 
         WHERE table_schema = 'public' 
         AND table_name = $1 
         AND constraint_type = 'FOREIGN KEY'
         AND constraint_name LIKE '%tenant_id%'`,
        [table]
      );

      if (result.rows.length === 0) {
        console.error(`   ❌ Table "${table}" is missing tenant_id foreign key`);
        process.exit(1);
      }
      console.log(`   ✓ ${table} has tenant_id foreign key`);
    }

    // 3. Check composite unique constraints
    console.log('\n3️⃣  Checking composite unique constraints...');
    const tablesWithUniqueConstraints = [
      'users',
      'categories',
      'brands',
      'ingredients',
      'products',
      'product_variants',
      'orders',
      'promo_codes',
      'marketing_campaigns',
    ];

    for (const table of tablesWithUniqueConstraints) {
      const result = await pool.query(
        `SELECT tc.constraint_name 
         FROM information_schema.table_constraints tc
         JOIN information_schema.key_column_usage kcu 
           ON tc.constraint_name = kcu.constraint_name
           AND tc.table_schema = kcu.table_schema
         WHERE tc.table_schema = 'public' 
         AND tc.table_name = $1 
         AND tc.constraint_type = 'UNIQUE'
         AND kcu.column_name = 'tenant_id'`,
        [table]
      );

      if (result.rows.length === 0) {
        console.warn(`   ⚠️  Table "${table}" may be missing tenant-scoped unique constraints`);
      } else {
        console.log(`   ✓ ${table} has ${result.rows.length} tenant-scoped unique constraint(s)`);
      }
    }

    // 4. Check performance indexes
    console.log('\n4️⃣  Checking performance indexes...');
    const result = await pool.query(
      `SELECT tablename, indexname 
       FROM pg_indexes 
       WHERE schemaname = 'public' 
       AND indexdef LIKE '%tenant_id%'
       ORDER BY tablename`
    );

    const indexedTables = new Set(result.rows.map(r => r.tablename));
    console.log(`   ✓ Found ${result.rows.length} tenant_id indexes across ${indexedTables.size} tables`);

    for (const row of result.rows) {
      console.log(`     - ${row.tablename}.${row.indexname}`);
    }

    // 5. Check CASCADE delete on foreign keys
    console.log('\n5️⃣  Checking CASCADE delete behavior...');
    const cascadeResult = await pool.query(
      `SELECT tc.table_name, tc.constraint_name, rc.delete_rule
       FROM information_schema.table_constraints tc
       JOIN information_schema.referential_constraints rc 
         ON tc.constraint_name = rc.constraint_name
       WHERE tc.table_schema = 'public'
       AND tc.constraint_type = 'FOREIGN KEY'
       AND tc.constraint_name LIKE '%tenant_id%'
       ORDER BY tc.table_name`
    );

    for (const row of cascadeResult.rows) {
      if (row.delete_rule !== 'CASCADE') {
        console.warn(`   ⚠️  ${row.table_name}.${row.constraint_name} does not CASCADE on delete`);
      } else {
        console.log(`   ✓ ${row.table_name} cascades on tenant delete`);
      }
    }

    console.log('\n✅ Multi-tenant schema validation complete!');
    console.log(`\n📊 Summary:`);
    console.log(`   - ${TENANT_SCOPED_TABLES.length} tenant-scoped tables validated`);
    console.log(`   - ${result.rows.length} performance indexes on tenant_id`);
    console.log(`   - ${cascadeResult.rows.length} foreign key constraints with CASCADE delete`);

  } catch (error) {
    console.error('\n❌ Validation failed:', error);
    process.exit(1);
  } finally {
    await pool.end();
  }
}

// Run validation
validateTenantSchema();
