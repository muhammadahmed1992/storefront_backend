import { Injectable, Inject } from '@nestjs/common';
import { Kysely } from 'kysely';
import { DATABASE_CONNECTION } from '@DataAccess/database.constants';
import { DB } from '@DataAccess/database.types';
import { CreateBrandDto } from './dto/create-brand.dto';
import { UpdateBrandDto } from './dto/update-brand.dto';

@Injectable()
export class BrandsRepository {
  constructor(
    @Inject(DATABASE_CONNECTION) private readonly db: Kysely<DB>,
  ) {}

  async findAll(tenantId: number) {
    return this.db
      .selectFrom('brands')
      .selectAll()
      .where('tenant_id', '=', tenantId)
      .where('deleted_at', 'is', null)
      .orderBy('name', 'asc')
      .execute();
  }

  async findById(id: number, tenantId: number) {
    return this.db
      .selectFrom('brands')
      .selectAll()
      .where('id', '=', id)
      .where('tenant_id', '=', tenantId)
      .where('deleted_at', 'is', null)
      .executeTakeFirst();
  }

  async findBySlug(slug: string, tenantId: number) {
    return this.db
      .selectFrom('brands')
      .selectAll()
      .where('slug', '=', slug)
      .where('tenant_id', '=', tenantId)
      .where('deleted_at', 'is', null)
      .executeTakeFirst();
  }

  async create(dto: CreateBrandDto, tenantId: number) {
    return this.db
      .insertInto('brands')
      .values({
        tenant_id: tenantId,
        name: dto.name,
        slug: dto.slug || this.generateSlug(dto.name),
        description: dto.description || null,
        logo_url: dto.logoUrl || null,
      })
      .returningAll()
      .executeTakeFirstOrThrow();
  }

  async update(id: number, dto: UpdateBrandDto, tenantId: number) {
    const updateData: any = {};

    if (dto.name !== undefined) updateData.name = dto.name;
    if (dto.slug !== undefined) updateData.slug = dto.slug;
    if (dto.description !== undefined) updateData.description = dto.description;
    if (dto.logoUrl !== undefined) updateData.logo_url = dto.logoUrl;

    return this.db
      .updateTable('brands')
      .set(updateData)
      .where('id', '=', id)
      .where('tenant_id', '=', tenantId)
      .where('deleted_at', 'is', null)
      .returningAll()
      .executeTakeFirst();
  }

  async delete(id: number, tenantId: number) {
    return this.db
      .updateTable('brands')
      .set({ deleted_at: new Date() })
      .where('id', '=', id)
      .where('tenant_id', '=', tenantId)
      .where('deleted_at', 'is', null)
      .returningAll()
      .executeTakeFirst();
  }

  private generateSlug(name: string): string {
    return name
      .toLowerCase()
      .trim()
      .replace(/[^\w\s-]/g, '')
      .replace(/[\s_-]+/g, '-')
      .replace(/^-+|-+$/g, '');
  }
}
