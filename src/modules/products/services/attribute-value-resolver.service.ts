import { BadRequestException, Injectable, Inject, NotFoundException } from '@nestjs/common';
import { Kysely } from 'kysely';
import { DATABASE_CONNECTION } from '@DataAccess/database.constants';
import { DB } from '@DataAccess/database.types';
import { tenantLocalStorage } from '@DataAccess/tenant-context/tenant-context';

@Injectable()
export class AttributeValueResolverService {
  constructor(@Inject(DATABASE_CONNECTION) private readonly db: Kysely<DB>) {}

  private get tenantId(): number {
    const store = tenantLocalStorage.getStore();
    if (!store) throw new Error('Tenant context required');
    return store.id;
  }

  async getOrCreateVariantValue(attributeTypeId: number, rawValue: string): Promise<number> {
    if (attributeTypeId <= 0) {
      throw new BadRequestException('Invalid attributeTypeId');
    }
    if (!rawValue?.trim()) {
      throw new BadRequestException('Attribute value is required');
    }

    const type = await this.db
      .selectFrom('attribute_types')
      .select(['id', 'data_type', 'min_length', 'max_length', 'min_value', 'max_value'])
      .where('tenant_id', '=', this.tenantId)
      .where('id', '=', attributeTypeId)
      .executeTakeFirst();

    if (!type) {
      throw new NotFoundException(`Attribute type ${attributeTypeId} not found`);
    }

    const canonical = this.canonicalize(rawValue, type.data_type);

    const existing = await this.db
      .selectFrom('attribute_values')
      .select('id')
      .where('tenant_id', '=', this.tenantId)
      .where('attribute_type_id', '=', attributeTypeId)
      .where('value', '=', canonical)
      .executeTakeFirst();

    if (existing) return existing.id;

    const maxOrder = await this.db
      .selectFrom('attribute_values')
      .select((eb) => eb.fn.max<number>('display_order').as('max_order'))
      .where('tenant_id', '=', this.tenantId)
      .where('attribute_type_id', '=', attributeTypeId)
      .executeTakeFirst();

    const row = await this.db
      .insertInto('attribute_values')
      .values({
        tenant_id: this.tenantId,
        attribute_type_id: attributeTypeId,
        value: canonical,
        display_name: canonical,
        display_order: (maxOrder?.max_order ?? 0) + 1,
      })
      .returning('id')
      .executeTakeFirstOrThrow();

    return row.id;
  }

  private canonicalize(raw: string, dataType: string): string {
    const trimmed = raw.trim();
    switch (dataType) {
      case 'number':
        return String(Number(trimmed));
      case 'boolean':
        return trimmed.toLowerCase() === 'true' ? 'true' : 'false';
      default:
        return trimmed;
    }
  }
}
