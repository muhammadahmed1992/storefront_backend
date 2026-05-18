import { Injectable, Inject } from '@nestjs/common';
import { Kysely } from 'kysely';
import { DATABASE_CONNECTION } from '@DataAccess/database.constants';
import { DB } from '@DataAccess/database.types';
import { CreateAttributeTypeDto } from './dto/create-attribute-type.dto';
import { UpdateAttributeTypeDto } from './dto/update-attribute-type.dto';
import { CreateAttributeValueDto } from './dto/create-attribute-value.dto';
import { UpdateAttributeValueDto } from './dto/update-attribute-value.dto';

@Injectable()
export class AttributesRepository {
  constructor(@Inject(DATABASE_CONNECTION) private readonly db: Kysely<DB>) {}

  // ==================== ATTRIBUTE TYPES ====================

  async createAttributeType(tenantId: number, dto: CreateAttributeTypeDto) {
    return await this.db
      .insertInto('attribute_types')
      .values({
        tenant_id: tenantId,
        name: dto.name,
        display_name: dto.display_name,
        data_type: dto.data_type,
        category_id: dto.category_id ?? null,
        is_searchable: dto.is_searchable ?? true,
        is_filterable: dto.is_filterable ?? true,
        min_length: dto.min_length ?? null,
        max_length: dto.max_length ?? null,
      })
      .returningAll()
      .executeTakeFirstOrThrow();
  }

  async findAllAttributeTypes(tenantId: number, categoryId?: number) {
    let query = this.db
      .selectFrom('attribute_types')
      .selectAll()
      .where('tenant_id', '=', tenantId)
      .orderBy('name', 'asc');

    if (categoryId !== undefined) {
      query = query.where((eb) =>
        eb.or([
          eb('category_id', '=', categoryId),
          eb('category_id', 'is', null), // Include global attributes
        ])
      );
    }

    return await query.execute();
  }

  async findAttributeTypeById(tenantId: number, id: number) {
    return await this.db
      .selectFrom('attribute_types')
      .selectAll()
      .where('tenant_id', '=', tenantId)
      .where('id', '=', id)
      .executeTakeFirst();
  }

  async updateAttributeType(tenantId: number, id: number, dto: UpdateAttributeTypeDto) {
    const updateData: any = {};
    
    if (dto.name !== undefined) updateData.name = dto.name;
    if (dto.display_name !== undefined) updateData.display_name = dto.display_name;
    if (dto.data_type !== undefined) updateData.data_type = dto.data_type;
    if (dto.category_id !== undefined) updateData.category_id = dto.category_id;
    if (dto.is_searchable !== undefined) updateData.is_searchable = dto.is_searchable;
    if (dto.is_filterable !== undefined) updateData.is_filterable = dto.is_filterable;
    if (dto.min_length !== undefined) updateData.min_length = dto.min_length;
    if (dto.max_length !== undefined) updateData.max_length = dto.max_length;

    if (Object.keys(updateData).length === 0) {
      return this.findAttributeTypeById(tenantId, id);
    }

    return await this.db
      .updateTable('attribute_types')
      .set(updateData)
      .where('tenant_id', '=', tenantId)
      .where('id', '=', id)
      .returningAll()
      .executeTakeFirst();
  }

  async deleteAttributeType(tenantId: number, id: number) {
    return await this.db
      .deleteFrom('attribute_types')
      .where('tenant_id', '=', tenantId)
      .where('id', '=', id)
      .returningAll()
      .executeTakeFirst();
  }

  // ==================== ATTRIBUTE VALUES ====================

  async createAttributeValue(tenantId: number, dto: CreateAttributeValueDto) {
    return await this.db
      .insertInto('attribute_values')
      .values({
        tenant_id: tenantId,
        attribute_type_id: dto.attribute_type_id,
        value: dto.value,
        display_name: dto.display_name ?? dto.value,
        display_order: dto.display_order ?? null,
      })
      .returningAll()
      .executeTakeFirstOrThrow();
  }

  async findAllAttributeValues(tenantId: number, attributeTypeId?: number) {
    let query = this.db
      .selectFrom('attribute_values')
      .selectAll()
      .where('tenant_id', '=', tenantId);

    if (attributeTypeId !== undefined) {
      query = query.where('attribute_type_id', '=', attributeTypeId);
    }

    return await query
      .orderBy('display_order', 'asc')
      .orderBy('value', 'asc')
      .execute();
  }

  async findAttributeValueById(tenantId: number, id: number) {
    return await this.db
      .selectFrom('attribute_values')
      .selectAll()
      .where('tenant_id', '=', tenantId)
      .where('id', '=', id)
      .executeTakeFirst();
  }

  async updateAttributeValue(tenantId: number, id: number, dto: UpdateAttributeValueDto) {
    const updateData: any = {};
    
    if (dto.value !== undefined) updateData.value = dto.value;
    if (dto.display_name !== undefined) updateData.display_name = dto.display_name;
    if (dto.display_order !== undefined) updateData.display_order = dto.display_order;

    if (Object.keys(updateData).length === 0) {
      return this.findAttributeValueById(tenantId, id);
    }

    return await this.db
      .updateTable('attribute_values')
      .set(updateData)
      .where('tenant_id', '=', tenantId)
      .where('id', '=', id)
      .returningAll()
      .executeTakeFirst();
  }

  async deleteAttributeValue(tenantId: number, id: number) {
    return await this.db
      .deleteFrom('attribute_values')
      .where('tenant_id', '=', tenantId)
      .where('id', '=', id)
      .returningAll()
      .executeTakeFirst();
  }

  async findAttributeValuesByTypeId(tenantId: number, attributeTypeId: number) {
    return await this.db
      .selectFrom('attribute_values')
      .selectAll()
      .where('tenant_id', '=', tenantId)
      .where('attribute_type_id', '=', attributeTypeId)
      .orderBy('display_order', 'asc')
      .orderBy('value', 'asc')
      .execute();
  }
}
