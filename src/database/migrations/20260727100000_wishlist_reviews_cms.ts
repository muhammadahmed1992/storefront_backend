import { Kysely, sql } from 'kysely';

export async function up(db: Kysely<any>): Promise<void> {
  // ═══════════════════════════════════════════════════════════════
  // PART 1: WISHLIST TABLE
  // ═══════════════════════════════════════════════════════════════
  await db.schema
    .createTable('wishlists')
    .ifNotExists()
    .addColumn('id', 'serial', (col) => col.primaryKey())
    .addColumn('tenant_id', 'integer', (col) => col.notNull().references('tenants.id').onDelete('cascade'))
    .addColumn('user_id', 'integer', (col) => col.notNull().references('users.id').onDelete('cascade'))
    .addColumn('product_id', 'integer', (col) => col.notNull().references('products.id').onDelete('cascade'))
    .addColumn('variant_id', 'integer', (col) => col.references('product_variants.id').onDelete('set null'))
    .addColumn('created_at', 'timestamp', (col) => col.defaultTo(sql`CURRENT_TIMESTAMP`))
    .execute();

  // Unique constraint: one wishlist entry per user/product/variant combo per tenant
  await db.schema
    .createIndex('idx_wishlists_unique')
    .on('wishlists')
    .columns(['tenant_id', 'user_id', 'product_id', 'variant_id'])
    .unique()
    .execute();

  await db.schema
    .createIndex('idx_wishlists_user')
    .on('wishlists')
    .columns(['tenant_id', 'user_id'])
    .execute();

  await db.schema
    .createIndex('idx_wishlists_product')
    .on('wishlists')
    .column('product_id')
    .execute();

  // ═══════════════════════════════════════════════════════════════
  // PART 2: ENHANCE PRODUCT_REVIEWS TABLE
  // ═══════════════════════════════════════════════════════════════
  // Add user_id for authenticated reviews
  await db.schema
    .alterTable('product_reviews')
    .addColumn('user_id', 'integer', (col) => col.references('users.id').onDelete('set null'))
    .execute();

  // Add review title
  await db.schema
    .alterTable('product_reviews')
    .addColumn('title', 'varchar(255)')
    .execute();

  // Add verified purchase flag
  await db.schema
    .alterTable('product_reviews')
    .addColumn('verified_purchase', 'boolean', (col) => col.defaultTo(false))
    .execute();

  // Add review status (pending, approved, rejected, hidden)
  await db.schema
    .alterTable('product_reviews')
    .addColumn('status', 'varchar(20)', (col) => col.defaultTo('pending'))
    .execute();

  // Add updated_at
  await db.schema
    .alterTable('product_reviews')
    .addColumn('updated_at', 'timestamp', (col) => col.defaultTo(sql`CURRENT_TIMESTAMP`))
    .execute();

  // Add helpful_count for future use
  await db.schema
    .alterTable('product_reviews')
    .addColumn('helpful_count', 'integer', (col) => col.defaultTo(0))
    .execute();

  // Create index for user reviews
  await db.schema
    .createIndex('idx_reviews_user')
    .on('product_reviews')
    .columns(['tenant_id', 'user_id'])
    .execute();

  // Create index for status filtering
  await db.schema
    .createIndex('idx_reviews_status')
    .on('product_reviews')
    .columns(['tenant_id', 'status'])
    .execute();

  // Unique constraint: one review per user per product per tenant
  // Note: Partial unique index (WHERE user_id IS NOT NULL) created via raw SQL
  await sql`
    CREATE UNIQUE INDEX IF NOT EXISTS idx_reviews_unique_user_product
    ON product_reviews (tenant_id, user_id, product_id)
    WHERE user_id IS NOT NULL
  `.execute(db);

  // ═══════════════════════════════════════════════════════════════
  // PART 3: CMS TABLES
  // ═══════════════════════════════════════════════════════════════

  // CMS Hero Slides
  await db.schema
    .createTable('cms_hero_slides')
    .ifNotExists()
    .addColumn('id', 'serial', (col) => col.primaryKey())
    .addColumn('tenant_id', 'integer', (col) => col.notNull().references('tenants.id').onDelete('cascade'))
    .addColumn('heading', 'varchar(255)')
    .addColumn('subheading', 'text')
    .addColumn('desktop_image_url', 'varchar(500)')
    .addColumn('mobile_image_url', 'varchar(500)')
    .addColumn('cta_text', 'varchar(100)')
    .addColumn('cta_url', 'varchar(500)')
    .addColumn('display_order', 'integer', (col) => col.defaultTo(0))
    .addColumn('is_active', 'boolean', (col) => col.defaultTo(true))
    .addColumn('created_at', 'timestamp', (col) => col.defaultTo(sql`CURRENT_TIMESTAMP`))
    .addColumn('updated_at', 'timestamp', (col) => col.defaultTo(sql`CURRENT_TIMESTAMP`))
    .execute();

  await db.schema
    .createIndex('idx_hero_slides_tenant')
    .on('cms_hero_slides')
    .columns(['tenant_id', 'is_active', 'display_order'])
    .execute();

  // CMS Branding
  await db.schema
    .createTable('cms_branding')
    .ifNotExists()
    .addColumn('id', 'serial', (col) => col.primaryKey())
    .addColumn('tenant_id', 'integer', (col) => col.notNull().references('tenants.id').onDelete('cascade').unique())
    .addColumn('logo_url', 'varchar(500)')
    .addColumn('logo_dark_url', 'varchar(500)')
    .addColumn('favicon_url', 'varchar(500)')
    .addColumn('og_image_url', 'varchar(500)')
    .addColumn('store_name', 'varchar(255)')
    .addColumn('store_tagline', 'varchar(500)')
    .addColumn('primary_color', 'varchar(20)')
    .addColumn('secondary_color', 'varchar(20)')
    .addColumn('created_at', 'timestamp', (col) => col.defaultTo(sql`CURRENT_TIMESTAMP`))
    .addColumn('updated_at', 'timestamp', (col) => col.defaultTo(sql`CURRENT_TIMESTAMP`))
    .execute();

  // CMS Homepage Sections
  await db.schema
    .createTable('cms_homepage_sections')
    .ifNotExists()
    .addColumn('id', 'serial', (col) => col.primaryKey())
    .addColumn('tenant_id', 'integer', (col) => col.notNull().references('tenants.id').onDelete('cascade'))
    .addColumn('section_type', 'varchar(50)', (col) => col.notNull()) // 'hero', 'featured_categories', 'featured_brands', 'campaign_banner', 'featured_products', 'testimonials', 'newsletter'
    .addColumn('display_order', 'integer', (col) => col.defaultTo(0))
    .addColumn('is_visible', 'boolean', (col) => col.defaultTo(true))
    .addColumn('config_json', 'jsonb', (col) => col.defaultTo(sql`'{}'::jsonb`))
    .addColumn('created_at', 'timestamp', (col) => col.defaultTo(sql`CURRENT_TIMESTAMP`))
    .addColumn('updated_at', 'timestamp', (col) => col.defaultTo(sql`CURRENT_TIMESTAMP`))
    .execute();

  await db.schema
    .createIndex('idx_homepage_sections_tenant')
    .on('cms_homepage_sections')
    .columns(['tenant_id', 'is_visible', 'display_order'])
    .execute();

  // Unique constraint: one section type per tenant
  await db.schema
    .createIndex('idx_homepage_sections_unique')
    .on('cms_homepage_sections')
    .columns(['tenant_id', 'section_type'])
    .unique()
    .execute();

  // CMS Media Library
  await db.schema
    .createTable('cms_media')
    .ifNotExists()
    .addColumn('id', 'serial', (col) => col.primaryKey())
    .addColumn('tenant_id', 'integer', (col) => col.notNull().references('tenants.id').onDelete('cascade'))
    .addColumn('filename', 'varchar(255)', (col) => col.notNull())
    .addColumn('original_filename', 'varchar(255)', (col) => col.notNull())
    .addColumn('url', 'varchar(500)', (col) => col.notNull())
    .addColumn('mime_type', 'varchar(100)')
    .addColumn('size_bytes', 'integer')
    .addColumn('width', 'integer')
    .addColumn('height', 'integer')
    .addColumn('alt_text', 'varchar(255)')
    .addColumn('folder', 'varchar(100)', (col) => col.defaultTo('general'))
    .addColumn('created_at', 'timestamp', (col) => col.defaultTo(sql`CURRENT_TIMESTAMP`))
    .execute();

  await db.schema
    .createIndex('idx_media_tenant')
    .on('cms_media')
    .columns(['tenant_id', 'folder'])
    .execute();
}

export async function down(db: Kysely<any>): Promise<void> {
  // Drop CMS tables
  await db.schema.dropTable('cms_media').ifExists().execute();
  await db.schema.dropTable('cms_homepage_sections').ifExists().execute();
  await db.schema.dropTable('cms_branding').ifExists().execute();
  await db.schema.dropTable('cms_hero_slides').ifExists().execute();

  // Remove review enhancements
  await db.schema.dropIndex('idx_reviews_unique_user_product').ifExists().execute();
  await db.schema.dropIndex('idx_reviews_status').ifExists().execute();
  await db.schema.dropIndex('idx_reviews_user').ifExists().execute();
  await db.schema.alterTable('product_reviews').dropColumn('helpful_count').execute();
  await db.schema.alterTable('product_reviews').dropColumn('updated_at').execute();
  await db.schema.alterTable('product_reviews').dropColumn('status').execute();
  await db.schema.alterTable('product_reviews').dropColumn('verified_purchase').execute();
  await db.schema.alterTable('product_reviews').dropColumn('title').execute();
  await db.schema.alterTable('product_reviews').dropColumn('user_id').execute();

  // Drop wishlist table
  await db.schema.dropTable('wishlists').ifExists().execute();
}
