import { Injectable, Inject } from '@nestjs/common';
import { Kysely } from 'kysely';
import { DATABASE_CONNECTION } from '@DataAccess/database.constants';
import { DB } from '@DataAccess/database.types';
import { BaseRepository } from '@DataAccess/base.repository';
import { CreateAttributeTypeDto } from './dto/create-attribute-type.dto';
import { UpdateAttributeTypeDto } from './dto/update-attribute-type.dto';
import { CreateAttributeValueDto } from './dto/create-attribute-value.dto';
import { UpdateAttributeValueDto } from './dto/update-attribute-value.dto';
import { slugifyAttributeName } from '@Common/utils/attribute-validation.util';

@Injectable()
export class AttributesRepository extends BaseRepository {
  constructor(@Inject(DATABASE_CONNECTION) db: Kysely<DB>) {
    super(db);
  }

  async createAttributeType(dto: CreateAttributeTypeDto) {
    const slug = dto.slug?.trim() || slugifyAttributeName(dto.name);

    return await this.db
      .insertInto('attribute_types')
      .values({
        tenant_id: this.tenantId,
        name: dto.name,
        slug,
        display_name: dto.display_name,
        data_type: dto.data_type,
        category_id: dto.category_id ?? null,
        is_required: dto.is_required ?? false,
        creates_variants: dto.creates_variants ?? false,
        is_searchable: dto.is_searchable ?? true,
        is_filterable: dto.is_filterable ?? true,
        min_length: dto.min_length ?? null,
        max_length: dto.max_length ?? null,
        min_value: dto.min_value != null ? String(dto.min_value) : null,
        max_value: dto.max_value != null ? String(dto.max_value) : null,
      })
      .returningAll()
      .executeTakeFirstOrThrow();
  }

  async findAllAttributeTypes(categoryId?: number) {
    let query = this.db
      .selectFrom('attribute_types')
      .selectAll()
      .where('tenant_id', '=', this.tenantId)
      .orderBy('name', 'asc');

    if (categoryId !== undefined) {
      query = query.where((eb) =>
        eb.or([
          eb('category_id', '=', categoryId),
          eb('category_id', 'is', null),
          eb('category_id', '=', 0),
        ]),
      );
    }

    return await query.execute();
  }

  async findAttributeTypeById(id: number) {
    return await this.db
      .selectFrom('attribute_types')
      .selectAll()
      .where('tenant_id', '=', this.tenantId)
      .where('id', '=', id)
      .executeTakeFirst();
  }

  async findAttributeTypeBySlug(slug: string) {
    return await this.db
      .selectFrom('attribute_types')
      .selectAll()
      .where('tenant_id', '=', this.tenantId)
      .where('slug', '=', slug)
      .executeTakeFirst();
  }

  async updateAttributeType(id: number, dto: UpdateAttributeTypeDto) {
    const updateData: Record<string, unknown> = {};

    if (dto.name !== undefined) updateData.name = dto.name;
    if (dto.slug !== undefined) updateData.slug = dto.slug;
    if (dto.display_name !== undefined) updateData.display_name = dto.display_name;
    if (dto.data_type !== undefined) updateData.data_type = dto.data_type;
    if (dto.category_id !== undefined) updateData.category_id = dto.category_id;
    if (dto.is_required !== undefined) updateData.is_required = dto.is_required;
    if (dto.creates_variants !== undefined) updateData.creates_variants = dto.creates_variants;
    if (dto.is_searchable !== undefined) updateData.is_searchable = dto.is_searchable;
    if (dto.is_filterable !== undefined) updateData.is_filterable = dto.is_filterable;
    if (dto.min_length !== undefined) updateData.min_length = dto.min_length;
    if (dto.max_length !== undefined) updateData.max_length = dto.max_length;
    if (dto.min_value !== undefined) {
      updateData.min_value = dto.min_value != null ? String(dto.min_value) : null;
    }
    if (dto.max_value !== undefined) {
      updateData.max_value = dto.max_value != null ? String(dto.max_value) : null;
    }

    if (Object.keys(updateData).length === 0) {
      return this.findAttributeTypeById(id);
    }

    return await this.db
      .updateTable('attribute_types')
      .set(updateData)
      .where('tenant_id', '=', this.tenantId)
      .where('id', '=', id)
      .returningAll()
      .executeTakeFirst();
  }

  async deleteAttributeType(id: number) {
    return await this.db
      .deleteFrom('attribute_types')
      .where('tenant_id', '=', this.tenantId)
      .where('id', '=', id)
      .returningAll()
      .executeTakeFirst();
  }

  async createAttributeValue(dto: CreateAttributeValueDto) {
    return await this.db
      .insertInto('attribute_values')
      .values({
        tenant_id: this.tenantId,
        attribute_type_id: dto.attribute_type_id,
        value: dto.value,
        display_name: dto.display_name ?? dto.value,
        display_order: dto.display_order ?? null,
      })
      .returningAll()
      .executeTakeFirstOrThrow();
  }

  async findAllAttributeValues(attributeTypeId?: number) {
    let query = this.db
      .selectFrom('attribute_values')
      .selectAll()
      .where('tenant_id', '=', this.tenantId);

    if (attributeTypeId !== undefined) {
      query = query.where('attribute_type_id', '=', attributeTypeId);
    }

    return await query.orderBy('display_order', 'asc').orderBy('value', 'asc').execute();
  }

  async findAttributeValueById(id: number) {
    return await this.db
      .selectFrom('attribute_values')
      .selectAll()
      .where('tenant_id', '=', this.tenantId)
      .where('id', '=', id)
      .executeTakeFirst();
  }

  async updateAttributeValue(id: number, dto: UpdateAttributeValueDto) {
    const updateData: Record<string, unknown> = {};

    if (dto.value !== undefined) updateData.value = dto.value;
    if (dto.display_name !== undefined) updateData.display_name = dto.display_name;
    if (dto.display_order !== undefined) updateData.display_order = dto.display_order;

    if (Object.keys(updateData).length === 0) {
      return this.findAttributeValueById(id);
    }

    return await this.db
      .updateTable('attribute_values')
      .set(updateData)
      .where('tenant_id', '=', this.tenantId)
      .where('id', '=', id)
      .returningAll()
      .executeTakeFirst();
  }

  async deleteAttributeValue(id: number) {
    return await this.db
      .deleteFrom('attribute_values')
      .where('tenant_id', '=', this.tenantId)
      .where('id', '=', id)
      .returningAll()
      .executeTakeFirst();
  }

  async findAttributeValuesByTypeId(attributeTypeId: number) {
    return await this.findAllAttributeValues(attributeTypeId);
  }
}
