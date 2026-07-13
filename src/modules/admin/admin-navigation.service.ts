import { BadRequestException, Injectable, Inject, Logger } from '@nestjs/common';
import { Kysely } from 'kysely';
import { DATABASE_CONNECTION } from '@DataAccess/database.constants';
import { DB } from '@DataAccess/database.types';
import { NavigationItemDto } from './dto/save-navigation.dto';
import { logLifecycleAction } from '@Common/utils/lifecycle-log.util';

export const STOREFRONT_NAV_KEY = 'storefront_nav_v1';

@Injectable()
export class AdminNavigationService {
  private readonly logger = new Logger(AdminNavigationService.name);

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
    return this.getNavigation(tenantId);
  }
}
