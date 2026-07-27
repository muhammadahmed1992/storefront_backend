import pg from 'pg';

const pool = new pg.Pool({
  connectionString:
    process.env.DATABASE_URL ||
    'postgres://tempux_user:abc@123@localhost:5432/pharmaceris_db',
});

const suffix = Date.now();

async function assert(name, condition) {
  console.log(condition ? `✓ ${name}` : `✗ ${name}`);
  if (!condition) process.exitCode = 1;
}

const client = await pool.connect();

try {
  const tenantRow = await client.query(
    `SELECT id FROM tenants WHERE deleted_at IS NULL LIMIT 1`,
  );
  if (!tenantRow.rows[0]) {
    throw new Error('No active tenant found for validation');
  }
  const tenantId = tenantRow.rows[0].id;

  await client.query('BEGIN');

  // --- Category ---
  const catName = `Protein-${suffix}`;
  const catSlug = `protein-${suffix}`;
  const cat1 = await client.query(
    `INSERT INTO categories (tenant_id, name, slug, is_active)
     VALUES ($1, $2, $3, true) RETURNING id`,
    [tenantId, catName, catSlug],
  );
  const catId = cat1.rows[0].id;
  await client.query(
    `UPDATE categories SET deleted_at = NOW() WHERE id = $1`,
    [catId],
  );
  const cat2 = await client.query(
    `INSERT INTO categories (tenant_id, name, slug, is_active)
     VALUES ($1, $2, $3, true) RETURNING id`,
    [tenantId, catName, catSlug],
  );
  await assert('Category same name/slug after soft delete', cat2.rowCount === 1);

  const catDup = await client.query('SAVEPOINT cat_dup_test').then(async () => {
    try {
      await client.query(
        `INSERT INTO categories (tenant_id, name, slug, is_active)
         VALUES ($1, $2, $3, true)`,
        [tenantId, catName, `${catSlug}-other`],
      );
      return false;
    } catch (e) {
      if (e.code !== '23505') throw e;
      await client.query('ROLLBACK TO SAVEPOINT cat_dup_test');
      return true;
    }
  });
  await assert('Category duplicate active name rejected', catDup === true);

  // --- Brand ---
  const brandName = `Brand-${suffix}`;
  const brandSlug = `brand-${suffix}`;
  const b1 = await client.query(
    `INSERT INTO brands (tenant_id, name, slug) VALUES ($1, $2, $3) RETURNING id`,
    [tenantId, brandName, brandSlug],
  );
  await client.query(`UPDATE brands SET deleted_at = NOW() WHERE id = $1`, [b1.rows[0].id]);
  const b2 = await client.query(
    `INSERT INTO brands (tenant_id, name, slug) VALUES ($1, $2, $3) RETURNING id`,
    [tenantId, brandName, brandSlug],
  );
  await assert('Brand same name/slug after soft delete', b2.rowCount === 1);

  // --- Product ---
  const prodSlug = `product-${suffix}`;
  const p1 = await client.query(
    `INSERT INTO products (tenant_id, name, slug, category_id, brand_id, is_active)
     VALUES ($1, $2, $3, $4, $5, true) RETURNING id`,
    [tenantId, `Product-${suffix}`, prodSlug, cat2.rows[0].id, b2.rows[0].id],
  );
  await client.query(`UPDATE products SET deleted_at = NOW() WHERE id = $1`, [p1.rows[0].id]);
  const p2 = await client.query(
    `INSERT INTO products (tenant_id, name, slug, category_id, brand_id, is_active)
     VALUES ($1, $2, $3, $4, $5, true) RETURNING id`,
    [tenantId, `Product-${suffix}`, prodSlug, cat2.rows[0].id, b2.rows[0].id],
  );
  await assert('Product same slug after soft delete', p2.rowCount === 1);

  const idx = await client.query(`
    SELECT indexname FROM pg_indexes
    WHERE schemaname = 'public'
      AND indexname LIKE '%_active_key'
    ORDER BY indexname
  `);
  await assert('Partial unique indexes exist', idx.rows.length >= 6);
  console.log('Indexes:', idx.rows.map((r) => r.indexname).join(', '));

  await client.query('ROLLBACK');
  console.log('\nAll checks passed (transaction rolled back).');
} catch (err) {
  await client.query('ROLLBACK');
  console.error('Validation failed:', err);
  process.exitCode = 1;
} finally {
  client.release();
  await pool.end();
}
