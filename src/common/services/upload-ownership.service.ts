import { BadRequestException, Injectable, Inject } from '@nestjs/common';
import { Kysely } from 'kysely';
import { DATABASE_CONNECTION } from '@DataAccess/database.constants';
import { DB } from '@DataAccess/database.types';

const STOREFRONT_NAV_KEY = 'storefront_nav_v1';

@Injectable()
export class UploadOwnershipService {
  constructor(@Inject(DATABASE_CONNECTION) private readonly db: Kysely<DB>) {}

  async assertTenantOwnsUpload(tenantId: number, relativePath: string): Promise<void> {
    const owned = await this.isTenantUpload(tenantId, relativePath);
    if (!owned) {
      throw new BadRequestException('Upload not found or not owned by this tenant.');
    }
  }

  private async isTenantUpload(tenantId: number, relativePath: string): Promise<boolean> {
    const brand = await this.db
      .selectFrom('brands')
      .select('id')
      .where('tenant_id', '=', tenantId)
      .where('logo_url', '=', relativePath)
      .executeTakeFirst();
    if (brand) return true;

    const category = await this.db
      .selectFrom('categories')
      .select('id')
      .where('tenant_id', '=', tenantId)
      .where('image_url', '=', relativePath)
      .executeTakeFirst();
    if (category) return true;

    const productImage = await this.db
      .selectFrom('product_images as pi')
      .innerJoin('products as p', 'p.id', 'pi.product_id')
      .select('pi.id')
      .where('p.tenant_id', '=', tenantId)
      .where('pi.image_url', '=', relativePath)
      .executeTakeFirst();
    if (productImage) return true;

    const nav = await this.db
      .selectFrom('app_settings')
      .select('value_json')
      .where('tenant_id', '=', tenantId)
      .where('key', '=', STOREFRONT_NAV_KEY)
      .executeTakeFirst();

    if (nav?.value_json != null && JSON.stringify(nav.value_json).includes(relativePath)) {
      return true;
    }

    return false;
  }
}
