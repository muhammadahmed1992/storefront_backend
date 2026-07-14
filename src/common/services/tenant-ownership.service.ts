import { BadRequestException, Injectable, Inject } from '@nestjs/common';
import { Kysely, Transaction } from 'kysely';
import { DATABASE_CONNECTION } from '@DataAccess/database.constants';
import { DB } from '@DataAccess/database.types';
import { tenantLocalStorage } from '@DataAccess/tenant-context/tenant-context';
import { applyCatalogActive } from '@Common/utils/soft-delete';

type DbOrTrx = Kysely<DB> | Transaction<DB>;

export type TenantOwnedCatalogEntity = 'category' | 'brand' | 'product';
export type TenantOwnedEntity =
  | TenantOwnedCatalogEntity
  | 'variant'
  | 'ingredient'
  | 'attribute_type'
  | 'attribute_value';

const ENTITY_LABELS: Record<TenantOwnedEntity, string> = {
  category: 'category',
  brand: 'brand',
  product: 'product',
  variant: 'variant',
  ingredient: 'ingredient',
  attribute_type: 'attribute type',
  attribute_value: 'attribute value',
};

@Injectable()
export class TenantOwnershipService {
  constructor(@Inject(DATABASE_CONNECTION) private readonly db: Kysely<DB>) {}

  private get tenantId(): number {
    const store = tenantLocalStorage.getStore();
    if (!store) {
      throw new Error('Tenant context required for ownership validation.');
    }
    return store.id;
  }

  private dbOrTrx(db?: DbOrTrx): DbOrTrx {
    return db ?? this.db;
  }

  private dedupeIds(ids: number[]): number[] {
    return [...new Set(ids.filter((id) => Number.isInteger(id) && id > 0))];
  }

  async assertCatalogIds(
    entity: TenantOwnedCatalogEntity,
    ids: number[],
    db?: DbOrTrx,
  ): Promise<void> {
    const unique = this.dedupeIds(ids);
    if (!unique.length) return;

    const conn = this.dbOrTrx(db);
    let query = conn.selectFrom(this.catalogTable(entity)).select('id');

    switch (entity) {
      case 'category':
      case 'product':
        query = applyCatalogActive(
          query.where('tenant_id', '=', this.tenantId).where('id', 'in', unique),
        );
        break;
      case 'brand':
        query = applyCatalogActive(
          query.where('tenant_id', '=', this.tenantId).where('id', 'in', unique),
          undefined,
          false,
        );
        break;
    }

    const rows = await query.execute();
    if (rows.length !== unique.length) {
      throw new BadRequestException(
        `One or more ${ENTITY_LABELS[entity]} references are invalid or unavailable.`,
      );
    }
  }

  async assertVariantIds(ids: number[], db?: DbOrTrx): Promise<void> {
    const unique = this.dedupeIds(ids);
    if (!unique.length) return;

    const conn = this.dbOrTrx(db);
    const rows = await conn
      .selectFrom('product_variants as pv')
      .innerJoin('products as p', 'p.id', 'pv.product_id')
      .select('pv.id')
      .where('pv.tenant_id', '=', this.tenantId)
      .where('p.tenant_id', '=', this.tenantId)
      .where('pv.id', 'in', unique)
      .where('pv.is_active', '=', true)
      .where('p.deleted_at', 'is', null)
      .where('p.is_active', '=', true)
      .execute();

    if (rows.length !== unique.length) {
      throw new BadRequestException(
        'One or more variant references are invalid or unavailable.',
      );
    }
  }

  async assertIngredientIds(ids: number[], db?: DbOrTrx): Promise<void> {
    const unique = this.dedupeIds(ids);
    if (!unique.length) return;

    const conn = this.dbOrTrx(db);
    const rows = await conn
      .selectFrom('ingredients')
      .select('id')
      .where('tenant_id', '=', this.tenantId)
      .where('id', 'in', unique)
      .execute();

    if (rows.length !== unique.length) {
      throw new BadRequestException(
        'One or more ingredient references are invalid or unavailable.',
      );
    }
  }

  async assertAttributeTypeIds(ids: number[], db?: DbOrTrx): Promise<void> {
    const unique = this.dedupeIds(ids);
    if (!unique.length) return;

    const conn = this.dbOrTrx(db);
    const rows = await conn
      .selectFrom('attribute_types')
      .select('id')
      .where('tenant_id', '=', this.tenantId)
      .where('id', 'in', unique)
      .execute();

    if (rows.length !== unique.length) {
      throw new BadRequestException(
        'One or more attribute type references are invalid or unavailable.',
      );
    }
  }

  async assertAttributeValueIds(
    ids: number[],
    attributeTypeId?: number,
    db?: DbOrTrx,
  ): Promise<void> {
    const unique = this.dedupeIds(ids);
    if (!unique.length) return;

    const conn = this.dbOrTrx(db);
    let query = conn
      .selectFrom('attribute_values')
      .select('id')
      .where('tenant_id', '=', this.tenantId)
      .where('id', 'in', unique);

    if (attributeTypeId != null) {
      query = query.where('attribute_type_id', '=', attributeTypeId);
    }

    const rows = await query.execute();
    if (rows.length !== unique.length) {
      throw new BadRequestException(
        'One or more attribute value references are invalid or unavailable.',
      );
    }
  }

  async assertCategoryId(categoryId: number, db?: DbOrTrx): Promise<void> {
    await this.assertCatalogIds('category', [categoryId], db);
  }

  async assertBrandIds(brandIds: number[], db?: DbOrTrx): Promise<void> {
    await this.assertCatalogIds('brand', brandIds, db);
  }

  private catalogTable(entity: TenantOwnedCatalogEntity): 'categories' | 'brands' | 'products' {
    switch (entity) {
      case 'category':
        return 'categories';
      case 'brand':
        return 'brands';
      case 'product':
        return 'products';
    }
  }
}
