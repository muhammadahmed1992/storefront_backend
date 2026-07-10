import pg from 'pg';

const pool = new pg.Pool({
  connectionString:
    process.env.DATABASE_URL ||
    'postgres://tempux_user:abc@123@localhost:5432/pharmaceris_db',
});

const queries = [
  [
    'invalid variant discounts',
    `SELECT id, discount_percent FROM product_variants
     WHERE discount_percent IS NOT NULL
       AND (discount_percent < 0 OR discount_percent > 100)`,
  ],
  [
    'invalid promo discount_type',
    `SELECT id, discount_type FROM promo_codes
     WHERE discount_type NOT IN ('percent', 'fixed_amount')`,
  ],
  [
    'invalid campaign discount_type',
    `SELECT id, discount_type FROM marketing_campaigns
     WHERE discount_type NOT IN ('percent', 'fixed_amount')`,
  ],
  [
    'invalid campaign target_type',
    `SELECT id, target_type FROM marketing_campaigns
     WHERE target_type NOT IN ('store','categories','brands','products','variants')`,
  ],
  [
    'users tenant_id nullable',
    `SELECT is_nullable FROM information_schema.columns
     WHERE table_schema = 'public' AND table_name = 'users' AND column_name = 'tenant_id'`,
  ],
  [
    'duplicate platform admin emails',
    `SELECT email, COUNT(*)::int AS cnt FROM users
     WHERE is_platform_admin = true GROUP BY email HAVING COUNT(*) > 1`,
  ],
  [
    'existing promo indexes',
    `SELECT indexname, indexdef FROM pg_indexes
     WHERE tablename = 'promo_codes' AND schemaname = 'public'`,
  ],
  [
    'existing marketing indexes',
    `SELECT indexname, indexdef FROM pg_indexes
     WHERE tablename = 'marketing_campaigns' AND schemaname = 'public'`,
  ],
];

for (const [label, sql] of queries) {
  const r = await pool.query(sql);
  console.log(`--- ${label} ---`);
  console.log(JSON.stringify(r.rows, null, 2));
}

await pool.end();
