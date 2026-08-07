import 'dotenv/config';
import { Pool } from 'pg';
import { Kysely, PostgresDialect } from 'kysely';
import { DB } from '../data-access/database.types';
import * as bcrypt from 'bcrypt';

function resolveDatabaseUrl(): string {
  const direct = process.env.DATABASE_URL;
  if (typeof direct === 'string' && direct.trim()) {
    return direct.trim();
  }

  const host = process.env.DB_HOST;
  const port = process.env.DB_PORT;
  const dbName = process.env.DB_NAME;
  const user = process.env.DB_USER;
  const password = process.env.DB_PASSWORD;

  const missing: string[] = [];
  if (!host) missing.push('DB_HOST');
  if (!port) missing.push('DB_PORT');
  if (!dbName) missing.push('DB_NAME');
  if (!user) missing.push('DB_USER');
  if (!password) missing.push('DB_PASSWORD');

  if (missing.length) {
    throw new Error(
      `Development seed: missing DB env vars: ${missing.join(
        ', ',
      )}. Set DATABASE_URL or DB_HOST/DB_PORT/DB_NAME/DB_USER/DB_PASSWORD.`,
    );
  }

  // Encode to be safe with special characters in credentials.
  const encUser = encodeURIComponent(String(user));
  const encPassword = encodeURIComponent(String(password));
  const encHost = encodeURIComponent(String(host));

  return `postgres://${encUser}:${encPassword}@${encHost}:${String(port)}/${String(dbName)}`;
}

interface SeedContext {
  db: Kysely<DB>;
  tenantId: number;
  adminUserId: number;
}

interface SeedStats {
  tenant: string;
  adminEmail: string;
  adminPassword: string;
  categories: number;
  brands: number;
  products: number;
  promotions: number;
}

async function seedRoles(db: Kysely<DB>): Promise<void> {
  const roles = [
    { name: 'super_admin' },
    { name: 'tenant_admin' },
    { name: 'customer' },
  ];

  for (const role of roles) {
    await db
      .insertInto('user_roles')
      .values(role)
      .onConflict((oc) => oc.column('name').doNothing())
      .execute();
  }
}

async function seedPlatformFeatures(db: Kysely<DB>): Promise<void> {
  const features = [
    { slug: 'campaigns', name: 'Marketing Campaigns', description: 'Run promotional campaigns', is_active: true },
    { slug: 'discounts', name: 'Product Discounts', description: 'Enable product-level discounts', is_active: true },
    { slug: 'promotions', name: 'Promotions', description: 'Enable promo codes for checkout', is_active: true },
    { slug: 'reviews', name: 'Product Reviews', description: 'Customer product reviews', is_active: true },
  ];

  for (const feature of features) {
    await db
      .insertInto('platform_features')
      .values(feature)
      .onConflict((oc) => oc.column('slug').doNothing())
      .execute();
  }
}

async function seedTenant(db: Kysely<DB>): Promise<number> {
  const existing = await db
    .selectFrom('tenants')
    .select('id')
    .where('domain_identifier', '=', 'localhost')
    .executeTakeFirst();

  if (existing) {
    console.log(`✓ Tenant already exists (ID: ${existing.id})`);
    return existing.id;
  }

  const result = await db
    .insertInto('tenants')
    .values({
      name: 'Demo Store',
      domain_identifier: 'localhost',
      storage_key: 'demo-store',
      is_active: true,
      currency_code: 'USD',
    })
    .returning('id')
    .executeTakeFirstOrThrow();

  console.log(`✓ Created tenant (ID: ${result.id})`);
  return result.id;
}

async function enableTenantFeatures(db: Kysely<DB>, tenantId: number): Promise<void> {
  const features = await db.selectFrom('platform_features').select('id').execute();

  for (const feature of features) {
    await db
      .insertInto('tenant_features')
      .values({
        tenant_id: tenantId,
        feature_id: feature.id,
        is_enabled: true,
        enabled_at: new Date(),
      })
      .onConflict((oc) => oc.columns(['tenant_id', 'feature_id']).doNothing())
      .execute();
  }
}

async function seedAdminUser(db: Kysely<DB>, tenantId: number): Promise<number> {
  const adminEmail = 'admin@demo.com';
  const adminPassword = 'Admin123!';

  const existing = await db
    .selectFrom('users')
    .select('id')
    .where('email', '=', adminEmail)
    .where('tenant_id', '=', tenantId)
    .executeTakeFirst();

  if (existing) {
    console.log(`✓ Admin user already exists (ID: ${existing.id})`);
    return existing.id;
  }

  const adminRoleId = await db
    .selectFrom('user_roles')
    .select('id')
    .where('name', '=', 'tenant_admin')
    .executeTakeFirstOrThrow()
    .then((r) => r.id);

  const passwordHash = await bcrypt.hash(adminPassword, 10);

  const result = await db
    .insertInto('users')
    .values({
      tenant_id: tenantId,
      email: adminEmail,
      password_hash: passwordHash,
      first_name: 'Demo',
      last_name: 'Admin',
      role_id: adminRoleId,
      is_active: true,
      is_platform_admin: false,
    })
    .returning('id')
    .executeTakeFirstOrThrow();

  console.log(`✓ Created admin user (ID: ${result.id})`);
  return result.id;
}

async function seedCategories(ctx: SeedContext): Promise<void> {
  const categories = [
    { name: 'Skincare', slug: 'skincare', description: 'Face and body skincare products' },
    { name: 'Haircare', slug: 'haircare', description: 'Shampoos, conditioners, and treatments' },
    { name: 'Makeup', slug: 'makeup', description: 'Cosmetics and beauty products' },
    { name: 'Fragrances', slug: 'fragrances', description: 'Perfumes and body sprays' },
    { name: 'Personal Care', slug: 'personal-care', description: 'Daily hygiene essentials' },
    { name: 'Wellness', slug: 'wellness', description: 'Health and wellness supplements' },
  ];

  for (const cat of categories) {
    const existing = await ctx.db
      .selectFrom('categories')
      .select('id')
      .where('tenant_id', '=', ctx.tenantId)
      .where('slug', '=', cat.slug)
      .where('deleted_at', 'is', null)
      .executeTakeFirst();

    if (existing) continue;

    await ctx.db.insertInto('categories').values({
      tenant_id: ctx.tenantId,
      name: cat.name,
      slug: cat.slug,
      description: cat.description,
      is_active: true,
    }).execute();
  }

  console.log(`✓ Seeded ${categories.length} categories`);
}

async function seedBrands(ctx: SeedContext): Promise<void> {
  const brands = [
    { name: 'Dermavive', slug: 'dermavive', description: 'Professional skincare solutions' },
    { name: 'HydraGlow', slug: 'hydraglow', description: 'Hydration-focused beauty' },
    { name: 'NatureLux', slug: 'naturelux', description: 'Natural and organic products' },
    { name: 'PureSense', slug: 'puresense', description: 'Sensitive skin specialists' },
    { name: 'VitalHair', slug: 'vitalhair', description: 'Premium haircare brand' },
    { name: 'RadiantYou', slug: 'radiantyou', description: 'Complete beauty essentials' },
  ];

  for (const brand of brands) {
    const existing = await ctx.db
      .selectFrom('brands')
      .select('id')
      .where('tenant_id', '=', ctx.tenantId)
      .where('slug', '=', brand.slug)
      .where('deleted_at', 'is', null)
      .executeTakeFirst();

    if (existing) continue;

    await ctx.db.insertInto('brands').values({
      tenant_id: ctx.tenantId,
      name: brand.name,
      slug: brand.slug,
      description: brand.description,
    }).execute();
  }

  console.log(`✓ Seeded ${brands.length} brands`);
}

async function seedProducts(ctx: SeedContext): Promise<void> {
  const categories = await ctx.db
    .selectFrom('categories')
    .select(['id', 'slug'])
    .where('tenant_id', '=', ctx.tenantId)
    .execute();

  const brands = await ctx.db
    .selectFrom('brands')
    .select(['id', 'slug'])
    .where('tenant_id', '=', ctx.tenantId)
    .execute();

  const skincareRow = categories.find((c) => c.slug === 'skincare');
  const haircareRow = categories.find((c) => c.slug === 'haircare');
  const makeupRow = categories.find((c) => c.slug === 'makeup');

  if (!skincareRow || !haircareRow || !makeupRow) {
    throw new Error('Development seed: missing required category slugs');
  }

  const dermaviveRow = brands.find((b) => b.slug === 'dermavive');
  const hydraglowRow = brands.find((b) => b.slug === 'hydraglow');
  const natureluxRow = brands.find((b) => b.slug === 'naturelux');

  if (!dermaviveRow || !hydraglowRow || !natureluxRow) {
    throw new Error('Development seed: missing required brand slugs');
  }

  const skincareId = skincareRow.id;
  const haircareId = haircareRow.id;
  const makeupId = makeupRow.id;

  const dermaviveId = dermaviveRow.id;
  const hydraglowId = hydraglowRow.id;
  const natureluxId = natureluxRow.id;

  const products = [
    {
      name: 'Hydrating Face Serum',
      slug: 'hydrating-face-serum',
      description: 'Deep hydration serum with hyaluronic acid',
      category_id: skincareId,
      brand_id: hydraglowId,
      base_price: '45.00',
      sku: 'HG-SERUM-001',
    },
    {
      name: 'Gentle Cleansing Foam',
      slug: 'gentle-cleansing-foam',
      description: 'pH-balanced facial cleanser for all skin types',
      category_id: skincareId,
      brand_id: dermaviveId,
      base_price: '28.00',
      sku: 'DV-CLEAN-001',
    },
    {
      name: 'Anti-Aging Night Cream',
      slug: 'anti-aging-night-cream',
      description: 'Rich moisturizer with retinol and peptides',
      category_id: skincareId,
      brand_id: dermaviveId,
      base_price: '65.00',
      sku: 'DV-CREAM-001',
    },
    {
      name: 'Vitamin C Brightening Mask',
      slug: 'vitamin-c-brightening-mask',
      description: 'Weekly treatment for radiant skin',
      category_id: skincareId,
      brand_id: hydraglowId,
      base_price: '38.00',
      sku: 'HG-MASK-001',
    },
    {
      name: 'Natural Hair Shampoo',
      slug: 'natural-hair-shampoo',
      description: 'Sulfate-free formula with botanical extracts',
      category_id: haircareId,
      brand_id: natureluxId,
      base_price: '22.00',
      sku: 'NL-SHAMP-001',
    },
    {
      name: 'Repairing Hair Conditioner',
      slug: 'repairing-hair-conditioner',
      description: 'Deep conditioning treatment for damaged hair',
      category_id: haircareId,
      brand_id: natureluxId,
      base_price: '24.00',
      sku: 'NL-COND-001',
    },
    {
      name: 'Volumizing Hair Spray',
      slug: 'volumizing-hair-spray',
      description: 'Lightweight hold with natural shine',
      category_id: haircareId,
      brand_id: hydraglowId,
      base_price: '18.00',
      sku: 'HG-SPRAY-001',
    },
    {
      name: 'Matte Foundation SPF 30',
      slug: 'matte-foundation-spf30',
      description: 'Long-lasting coverage with sun protection',
      category_id: makeupId,
      brand_id: dermaviveId,
      base_price: '42.00',
      sku: 'DV-FOUND-001',
    },
    {
      name: 'Hydrating Lip Gloss',
      slug: 'hydrating-lip-gloss',
      description: 'Sheer color with moisturizing formula',
      category_id: makeupId,
      brand_id: hydraglowId,
      base_price: '16.00',
      sku: 'HG-GLOSS-001',
    },
    {
      name: 'Natural Blush Palette',
      slug: 'natural-blush-palette',
      description: '4-shade palette for everyday looks',
      category_id: makeupId,
      brand_id: natureluxId,
      base_price: '32.00',
      sku: 'NL-BLUSH-001',
    },
    {
      name: 'Eye Revitalizing Cream',
      slug: 'eye-revitalizing-cream',
      description: 'Reduces puffiness and dark circles',
      category_id: skincareId,
      brand_id: dermaviveId,
      base_price: '52.00',
      sku: 'DV-EYE-001',
    },
    {
      name: 'Daily Sunscreen SPF 50',
      slug: 'daily-sunscreen-spf50',
      description: 'Lightweight protection for daily use',
      category_id: skincareId,
      brand_id: hydraglowId,
      base_price: '26.00',
      sku: 'HG-SUN-001',
    },
    {
      name: 'Exfoliating Body Scrub',
      slug: 'exfoliating-body-scrub',
      description: 'Natural sugar scrub with essential oils',
      category_id: skincareId,
      brand_id: natureluxId,
      base_price: '29.00',
      sku: 'NL-SCRUB-001',
    },
    {
      name: 'Argan Oil Hair Treatment',
      slug: 'argan-oil-hair-treatment',
      description: 'Nourishing oil for shine and softness',
      category_id: haircareId,
      brand_id: natureluxId,
      base_price: '34.00',
      sku: 'NL-OIL-001',
    },
    {
      name: 'Waterproof Mascara',
      slug: 'waterproof-mascara',
      description: 'Volumizing formula that lasts all day',
      category_id: makeupId,
      brand_id: dermaviveId,
      base_price: '19.00',
      sku: 'DV-MASC-001',
    },
    {
      name: 'Tinted Moisturizer',
      slug: 'tinted-moisturizer',
      description: 'Light coverage with hydration',
      category_id: makeupId,
      brand_id: hydraglowId,
      base_price: '36.00',
      sku: 'HG-TINT-001',
    },
    {
      name: 'Clarifying Toner',
      slug: 'clarifying-toner',
      description: 'Balances skin pH and minimizes pores',
      category_id: skincareId,
      brand_id: dermaviveId,
      base_price: '24.00',
      sku: 'DV-TONE-001',
    },
    {
      name: 'Curl Defining Gel',
      slug: 'curl-defining-gel',
      description: 'Frizz-free curls without crunch',
      category_id: haircareId,
      brand_id: hydraglowId,
      base_price: '21.00',
      sku: 'HG-GEL-001',
    },
    {
      name: 'Mineral Eyeshadow Quad',
      slug: 'mineral-eyeshadow-quad',
      description: 'Natural mineral pigments, cruelty-free',
      category_id: makeupId,
      brand_id: natureluxId,
      base_price: '28.00',
      sku: 'NL-SHADOW-001',
    },
    {
      name: 'Nourishing Hand Cream',
      slug: 'nourishing-hand-cream',
      description: 'Non-greasy formula with shea butter',
      category_id: skincareId,
      brand_id: natureluxId,
      base_price: '14.00',
      sku: 'NL-HAND-001',
    },
  ];

  let created = 0;

  for (const product of products) {
    const existing = await ctx.db
      .selectFrom('products')
      .select('id')
      .where('tenant_id', '=', ctx.tenantId)
      .where('slug', '=', product.slug)
      .where('deleted_at', 'is', null)
      .executeTakeFirst();

    if (existing) {
      continue;
    }

    const productResult = await ctx.db
      .insertInto('products')
      .values({
        tenant_id: ctx.tenantId,
        name: product.name,
        slug: product.slug,
        description: product.description,
        category_id: product.category_id,
        brand_id: product.brand_id,
        sku: product.sku,
        is_active: true,
      })
      .returning('id')
      .executeTakeFirstOrThrow();

    // Create default variant
    await ctx.db
      .insertInto('product_variants')
      .values({
        product_id: productResult.id,
        tenant_id: ctx.tenantId,
        sku: product.sku,
        selling_price: product.base_price,
        stock_quantity: Math.floor(Math.random() * 100) + 20,
      })
      .execute();

    // Add placeholder image
    await ctx.db
      .insertInto('product_images')
      .values({
        product_id: productResult.id,
        image_url: 'https://via.placeholder.com/400x400?text=' + encodeURIComponent(product.name),
        display_order: 1,
        is_primary: true,
      })
      .execute();

    created++;
  }

  console.log(`✓ Seeded ${created} products`);
}

async function seedCampaign(ctx: SeedContext): Promise<void> {
  const existing = await ctx.db
    .selectFrom('marketing_campaigns')
    .select('id')
    .where('tenant_id', '=', ctx.tenantId)
    .where('slug', '=', 'summer-sale')
    .executeTakeFirst();

  const campaignId = existing?.id;

  const now = new Date();
  const validFrom = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000); // 7 days ago
  const validUntil = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000); // 30 days from now

  let resolvedCampaignId = campaignId;
  if (!resolvedCampaignId) {
    const created = await ctx.db
      .insertInto('marketing_campaigns')
      .values({
        tenant_id: ctx.tenantId,
        title: 'Summer Sale',
        slug: 'summer-sale',
        description: 'Get 20% off on all skincare products this summer',
        type: 'campaign',
        target_type: 'categories',
        discount_type: 'percent',
        discount_value: '20.00',
        valid_from: validFrom,
        valid_until: validUntil,
        is_active: true,
      })
      .returning('id')
      .executeTakeFirstOrThrow();

    resolvedCampaignId = created.id;
  }

  const skincareCategory = await ctx.db
    .selectFrom('categories')
    .select('id')
    .where('tenant_id', '=', ctx.tenantId)
    .where('slug', '=', 'skincare')
    .where('deleted_at', 'is', null)
    .executeTakeFirstOrThrow();

  // campaign_targets uses singular target_type: 'category'
  await ctx.db
    .insertInto('campaign_targets')
    .values({
      tenant_id: ctx.tenantId,
      campaign_id: resolvedCampaignId,
      target_type: 'category',
      target_id: skincareCategory.id,
    })
    .onConflict((oc) =>
      oc.columns(['campaign_id', 'target_type', 'target_id']).doNothing(),
    )
    .execute();

  console.log(campaignId ? '✓ Campaign already exists' : '✓ Seeded campaign');
}

async function seedPromoCodes(ctx: SeedContext): Promise<void> {
  const code = 'SUMMER20';

  const existing = await ctx.db
    .selectFrom('promo_codes')
    .select('id')
    .where('tenant_id', '=', ctx.tenantId)
    .where('code', '=', code)
    .where('deleted_at', 'is', null)
    .executeTakeFirst();

  if (existing) {
    console.log('✓ Promo code already exists');
    return;
  }

  const now = new Date();
  const validFrom = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
  const validUntil = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);

  await ctx.db
    .insertInto('promo_codes')
    .values({
      tenant_id: ctx.tenantId,
      code,
      discount_type: 'percent',
      discount_value: '20.00',
      min_order_amount: '0',
      max_uses: null,
      used_count: 0,
      valid_from: validFrom,
      valid_until: validUntil,
      is_active: true,
      deleted_at: null,
    })
    .execute();

  console.log('✓ Seeded promo code');
}

async function runSeed(): Promise<SeedStats> {
  const connectionString = resolveDatabaseUrl();
  const pool = new Pool({ connectionString });

  const db = new Kysely<DB>({
    dialect: new PostgresDialect({ pool }),
  });

  console.log('\n🌱 Starting database seed...\n');

  try {
    // Seed infrastructure
    await seedRoles(db);
    await seedPlatformFeatures(db);

    // Seed tenant
    const tenantId = await seedTenant(db);
    await enableTenantFeatures(db, tenantId);

    // Seed admin user
    const adminUserId = await seedAdminUser(db, tenantId);

    const ctx: SeedContext = { db, tenantId, adminUserId };

    // Seed catalog
    await seedCategories(ctx);
    await seedBrands(ctx);
    await seedProducts(ctx);
    await seedCampaign(ctx);
    await seedPromoCodes(ctx);

    // Gather stats
    const categoriesCount = await db
      .selectFrom('categories')
      .select((eb) => eb.fn.countAll<number>().as('count'))
      .where('tenant_id', '=', tenantId)
      .executeTakeFirstOrThrow()
      .then((r) => r.count);

    const brandsCount = await db
      .selectFrom('brands')
      .select((eb) => eb.fn.countAll<number>().as('count'))
      .where('tenant_id', '=', tenantId)
      .executeTakeFirstOrThrow()
      .then((r) => r.count);

    const productsCount = await db
      .selectFrom('products')
      .select((eb) => eb.fn.countAll<number>().as('count'))
      .where('tenant_id', '=', tenantId)
      .executeTakeFirstOrThrow()
      .then((r) => r.count);

    const promotionsCount = await db
      .selectFrom('promo_codes')
      .select((eb) => eb.fn.countAll<number>().as('count'))
      .where('tenant_id', '=', tenantId)
      .where('deleted_at', 'is', null)
      .executeTakeFirstOrThrow()
      .then((r) => r.count);

    return {
      tenant: 'Demo Store',
      adminEmail: 'admin@demo.com',
      adminPassword: 'Admin123!',
      categories: categoriesCount,
      brands: brandsCount,
      products: productsCount,
      promotions: promotionsCount,
    };
  } finally {
    await db.destroy();
  }
}

// Execute seed
runSeed()
  .then((stats) => {
    console.log('\n' + '='.repeat(50));
    console.log('✅ Development seed completed successfully');
    console.log('='.repeat(50));
    console.log(`
Tenant:        ${stats.tenant}
Domain:        localhost

Admin User:    ${stats.adminEmail}
Password:      ${stats.adminPassword}

Categories:    ${stats.categories}
Brands:        ${stats.brands}
Products:      ${stats.products}
Promotions:    ${stats.promotions}

Next steps:
- Start backend:  npm run dev
- Visit:          http://localhost:3000
- Admin login:    Use credentials above
`);
    console.log('='.repeat(50) + '\n');
    process.exit(0);
  })
  .catch((error) => {
    console.error('\n❌ Seed failed:', error);
    process.exit(1);
  });
