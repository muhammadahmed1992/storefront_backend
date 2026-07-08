import { BadRequestException, Injectable, Inject } from '@nestjs/common';
import { Kysely } from 'kysely';
import { DATABASE_CONNECTION } from '@DataAccess/database.constants';
import { DB } from '@DataAccess/database.types';
import { NavigationItemDto } from './dto/save-navigation.dto';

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

  async saveNavigation(tenantId: number, items: NavigationItemDto[]) {
    if (!Array.isArray(items)) {
      throw new BadRequestException("Body 'items' must be a JSON array.");
    }

    // app_settings.value_json is jsonb. The pg driver serializes JS Array values as
    // PostgreSQL array literals ({...}), not JSON arrays — pass JSON text instead.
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

    return this.getNavigation(tenantId);
  }
}
