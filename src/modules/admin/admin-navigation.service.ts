import { BadRequestException, Injectable, Inject } from '@nestjs/common';
import { Kysely, sql } from 'kysely';
import { DATABASE_CONNECTION } from '@DataAccess/database.constants';
import { DB } from '@DataAccess/database.types';

export const STOREFRONT_NAV_KEY = 'storefront_nav_v1';

@Injectable()
export class AdminNavigationService {
  constructor(@Inject(DATABASE_CONNECTION) private readonly db: Kysely<DB>) {}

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
    return {
      items,
      updatedAt: row.updated_at
        ? new Date(row.updated_at as Date).toISOString()
        : null,
    };
  }

  async saveNavigation(tenantId: number, items: unknown) {
    if (!Array.isArray(items)) {
      throw new BadRequestException("Body 'items' must be a JSON array.");
    }

    // Validate each item has required brand_id property
    const validItems = items.filter(item => {
      if (!item || typeof item !== 'object' || Array.isArray(item)) {
        console.warn('[AdminNavigationService] Invalid item (not an object):', item);
        return false;
      }
      if (!('brand_id' in item) || typeof item['brand_id'] !== 'number') {
        console.warn('[AdminNavigationService] Invalid item (missing or invalid brand_id):', item);
        return false;
      }
      return true;
    });

    console.log(`[AdminNavigationService] Validated ${validItems.length}/${items.length} items`);

    if (validItems.length === 0 && items.length > 0) {
      throw new BadRequestException('No valid navigation items provided (all items missing brand_id)');
    }

    // Use sql.raw with JSON.stringify for JSONB columns
    const valueJson = sql`${JSON.stringify(validItems)}::jsonb`;

    await this.db
      .insertInto('app_settings')
      .values({
        tenant_id: tenantId,
        key: STOREFRONT_NAV_KEY,
        value_json: valueJson as any,
        updated_at: new Date(),
      })
      .onConflict((oc) =>
        oc.columns(['tenant_id', 'key']).doUpdateSet({
          value_json: valueJson as any,
          updated_at: new Date(),
        }),
      )
      .execute();

    return this.getNavigation(tenantId);
  }
}
