import pg from 'pg';

const pool = new pg.Pool({
  connectionString:
    process.env.DATABASE_URL ||
    'postgres://tempux_user:abc@123@localhost:5432/pharmaceris_db',
});

const queries = [
  [
    'tenants columns',
    `SELECT column_name FROM information_schema.columns
     WHERE table_schema = 'public' AND table_name = 'tenants' ORDER BY ordinal_position`,
  ],
  [
    'marketing_campaigns columns',
    `SELECT column_name FROM information_schema.columns
     WHERE table_schema = 'public' AND table_name = 'marketing_campaigns' ORDER BY ordinal_position`,
  ],
  [
    'check constraints',
    `SELECT conname, pg_get_constraintdef(oid) AS def
     FROM pg_constraint
     WHERE conrelid IN (
       'product_variants'::regclass,
       'marketing_campaigns'::regclass,
       'promo_codes'::regclass
     ) AND contype = 'c'`,
  ],
  [
    'new indexes',
    `SELECT indexname, indexdef FROM pg_indexes
     WHERE schemaname = 'public'
       AND indexname IN (
         'users_platform_admin_email_key',
         'idx_marketing_campaigns_tenant_active_dates',
         'idx_promo_codes_tenant_active'
       )`,
  ],
];

for (const [label, sql] of queries) {
  const r = await pool.query(sql);
  console.log(`--- ${label} ---`);
  console.log(JSON.stringify(r.rows, null, 2));
}

await pool.end();
