import { Injectable, Inject } from '@nestjs/common';
import { Kysely } from 'kysely';
import { DATABASE_CONNECTION } from '@DataAccess/database.constants';
import { DB } from '@DataAccess/database.types';
import { BaseRepository } from '@DataAccess/base.repository';
import { CreateBrandDto } from './dto/create-brand.dto';
import { UpdateBrandDto } from './dto/update-brand.dto';

@Injectable()
export class BrandsRepository extends BaseRepository {
  constructor(@Inject(DATABASE_CONNECTION) db: Kysely<DB>) {
    super(db);
  }

  async findAll() {
    return this.db
      .selectFrom('brands')
      .selectAll()
      .where('tenant_id', '=', this.tenantId)
      .where('deleted_at', 'is', null)
      .orderBy('name', 'asc')
      .execute();
  }

  async findById(id: number) {
    return this.db
      .selectFrom('brands')
      .selectAll()
      .where('id', '=', id)
      .where('tenant_id', '=', this.tenantId)
      .where('deleted_at', 'is', null)
      .executeTakeFirst();
  }

  async findBySlug(slug: string) {
    return this.db
      .selectFrom('brands')
      .selectAll()
      .where('slug', '=', slug)
      .where('tenant_id', '=', this.tenantId)
      .where('deleted_at', 'is', null)
      .executeTakeFirst();
  }

  async create(dto: CreateBrandDto) {
    return this.db
      .insertInto('brands')
      .values({
        tenant_id: this.tenantId,
        name: dto.name,
        slug: dto.slug || this.generateSlug(dto.name),
        description: dto.description || null,
        logo_url: dto.logoUrl || null,
      })
      .returningAll()
      .executeTakeFirstOrThrow();
  }

  async update(id: number, dto: UpdateBrandDto) {
    const updateData: Record<string, unknown> = {};

    if (dto.name !== undefined) updateData.name = dto.name;
    if (dto.slug !== undefined) updateData.slug = dto.slug;
    if (dto.description !== undefined) updateData.description = dto.description;
    if (dto.logoUrl !== undefined) updateData.logo_url = dto.logoUrl;

    return this.db
      .updateTable('brands')
      .set(updateData)
      .where('id', '=', id)
      .where('tenant_id', '=', this.tenantId)
      .where('deleted_at', 'is', null)
      .returningAll()
      .executeTakeFirst();
  }

  async delete(id: number) {
    return this.db
      .updateTable('brands')
      .set({ deleted_at: new Date() })
      .where('id', '=', id)
      .where('tenant_id', '=', this.tenantId)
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
