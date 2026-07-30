import { BadRequestException, Injectable, Inject, Logger, Optional } from '@nestjs/common';
import { Kysely } from 'kysely';
import { DATABASE_CONNECTION } from '@DataAccess/database.constants';
import { DB } from '@DataAccess/database.types';
import { NavigationItemDto } from './dto/save-navigation.dto';
import { logLifecycleAction } from '@Common/utils/lifecycle-log.util';
import { TenantOwnershipService } from '@Common/services/tenant-ownership.service';
import { HtmlCacheInvalidationService } from '@Modules/storefront-html/services/html-cache-invalidation.service';
import { invalidateTenantStorefrontHtmlCache } from '@Common/utils/invalidate-tenant-storefront-html-cache.util';

export const STOREFRONT_NAV_KEY = 'storefront_nav_v1';

@Injectable()
export class AdminNavigationService {
  private readonly logger = new Logger(AdminNavigationService.name);

  constructor(
    @Inject(DATABASE_CONNECTION) private readonly db: Kysely<DB>,
    private readonly ownership: TenantOwnershipService,
    @Optional()
    private readonly htmlCacheInvalidation?: HtmlCacheInvalidationService,
  ) {}

  async getNavigation(tenantId: number) {
    const row = await this.db
      .selectFrom('app_settings')
      .select(['value_json', 'updated_at'])
      .where('tenant_id', '=', tenantId)
      .where('key', '=', STOREFRONT_NAV_KEY)
      .executeTakeFirst();

    if (!row) {
      return { items: [], updatedAt: null };
    }

    const items = Array.isArray(row.value_json) ? row.value_json : [];
    
    // Enrich each brand with slug + associated categories from products
    const enrichedItems = await this.enrichNavigationWithCategories(tenantId, items);

    return {
      items: enrichedItems,
      updatedAt: row.updated_at
        ? new Date(row.updated_at as Date).toISOString()
        : null,
    };
  }

  private async enrichNavigationWithCategories(
    tenantId: number,
    items: any[],
  ): Promise<any[]> {
    if (!items.length) return items;

    const brandIds = items.map((item) => item.brand_id).filter((id) => id > 0);
    if (!brandIds.length) return items;

    const [brandRows, brandCategories] = await Promise.all([
      this.db
        .selectFrom('brands')
        .select(['id', 'slug'])
        .where('tenant_id', '=', tenantId)
        .where('id', 'in', brandIds)
        .where('deleted_at', 'is', null)
        .execute(),
      this.db
        .selectFrom('products')
        .innerJoin('categories', 'categories.id', 'products.category_id')
        .select([
          'products.brand_id',
          'categories.id as category_id',
          'categories.name as category_name',
          'categories.slug as category_slug',
          'categories.image_url as category_image_url',
        ])
        .where('products.tenant_id', '=', tenantId)
        .where('products.brand_id', 'in', brandIds)
        .where('products.deleted_at', 'is', null)
        .where('categories.deleted_at', 'is', null)
        .where('categories.is_active', '=', true)
        .distinct()
        .execute(),
    ]);

    const slugMap = new Map<number, string>(
      brandRows.map((row) => [Number(row.id), String(row.slug ?? '')]),
    );

    // Build lookup map: brandId -> categories[]
    const categoryMap = new Map<number, any[]>();
    for (const row of brandCategories) {
      if (!categoryMap.has(row.brand_id)) {
        categoryMap.set(row.brand_id, []);
      }
      categoryMap.get(row.brand_id)!.push({
        id: row.category_id,
        name: row.category_name,
        slug: row.category_slug,
        imageUrl: row.category_image_url,
      });
    }

    // Enrich items with canonical brand slugs and discovered categories
    return items.map((item) => ({
      ...item,
      brand_slug: this.resolveCanonicalBrandSlug(
        item.brand_slug,
        slugMap.get(item.brand_id),
      ),
      categories: categoryMap.get(item.brand_id) || [],
    }));
  }

  /** DB slug wins; never persist a numeric placeholder as brand_slug. */
  private resolveCanonicalBrandSlug(
    stored: string | undefined,
    fromDb: string | undefined,
  ): string | undefined {
    const dbSlug = String(fromDb ?? '').trim();
    if (dbSlug && !/^\d+$/.test(dbSlug)) return dbSlug;

    const storedSlug = String(stored ?? '').trim();
    if (storedSlug && !/^\d+$/.test(storedSlug)) return storedSlug;

    return undefined;
  }

  async saveNavigation(tenantId: number, items: NavigationItemDto[]) {
    if (!Array.isArray(items)) {
      throw new BadRequestException("Body 'items' must be a JSON array.");
    }

    await this.assertNavigationReferences(items);

    const valueJson = JSON.stringify(items);

    await this.db
      .insertInto('app_settings')
      .values({
        tenant_id: tenantId,
        key: STOREFRONT_NAV_KEY,
        value_json: valueJson,
        updated_at: new Date(),
      })
      .onConflict((oc) =>
        oc.columns(['tenant_id', 'key']).doUpdateSet({
          value_json: valueJson,
          updated_at: new Date(),
        }),
      )
      .execute();

    logLifecycleAction(this.logger, 'navigation', 'update', STOREFRONT_NAV_KEY, tenantId);
    invalidateTenantStorefrontHtmlCache(this.htmlCacheInvalidation, tenantId);
    return this.getNavigation(tenantId);
  }

  private async assertNavigationReferences(items: NavigationItemDto[]) {
    const brandIds = items.map((item) => item.brand_id).filter((id) => id > 0);
    await this.ownership.assertBrandIds(brandIds);

    const categoryIds: number[] = [];
    for (const item of items) {
      for (const group of item.groups ?? []) {
        for (const link of group.links ?? []) {
          if (link.category_id && link.category_id > 0) {
            categoryIds.push(link.category_id);
          }
        }
      }
    }

    if (categoryIds.length) {
      await this.ownership.assertCatalogIds('category', categoryIds);
    }
  }
}
