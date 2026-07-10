import pg from 'pg';

const pool = new pg.Pool({
  connectionString:
    process.env.DATABASE_URL ||
    'postgres://tempux_user:abc@123@localhost:5432/pharmaceris_db',
});

const r = await pool.query(`
  SELECT conname, pg_get_constraintdef(oid) AS def, conrelid::regclass AS table_name
  FROM pg_constraint
  WHERE conrelid IN ('categories'::regclass, 'brands'::regclass, 'products'::regclass)
    AND contype = 'u'
  ORDER BY conname
`);

console.log(JSON.stringify(r.rows, null, 2));
await pool.end();
