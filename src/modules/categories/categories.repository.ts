import { Injectable, Inject } from '@nestjs/common';
import { Kysely } from 'kysely';
import { DATABASE_CONNECTION } from '@DataAccess/database.constants';
import { DB } from '@DataAccess/database.types';
import { CreateCategoryDto } from './dto/create-category.dto';
import { UpdateCategoryDto } from './dto/update-category.dto';

@Injectable()
export class CategoriesRepository {
  constructor(
    @Inject(DATABASE_CONNECTION) private readonly db: Kysely<DB>,
  ) {}

  /**
   * Find all categories for a tenant
   * Returns flat list - tree structure built in service layer
   */
  async findAll(tenantId: number) {
    return this.db
      .selectFrom('categories')
      .selectAll()
      .where('tenant_id', '=', tenantId)
      .where('deleted_at', 'is', null)
      .orderBy('display_order', 'asc')
      .orderBy('name', 'asc')
      .execute();
  }

  /**
   * Find category by ID
   */
  async findById(id: number, tenantId: number) {
    return this.db
      .selectFrom('categories')
      .selectAll()
      .where('id', '=', id)
      .where('tenant_id', '=', tenantId)
      .where('deleted_at', 'is', null)
      .executeTakeFirst();
  }

  /**
   * Find category by slug
   */
  async findBySlug(slug: string, tenantId: number) {
    return this.db
      .selectFrom('categories')
      .selectAll()
      .where('slug', '=', slug)
      .where('tenant_id', '=', tenantId)
      .where('deleted_at', 'is', null)
      .executeTakeFirst();
  }

  /**
   * Find child categories
   */
  async findChildren(parentId: number, tenantId: number) {
    return this.db
      .selectFrom('categories')
      .selectAll()
      .where('parent_id', '=', parentId)
      .where('tenant_id', '=', tenantId)
      .where('deleted_at', 'is', null)
      .orderBy('display_order', 'asc')
      .orderBy('name', 'asc')
      .execute();
  }

  /**
   * Create new category
   */
  async create(dto: CreateCategoryDto, tenantId: number) {
    return this.db
      .insertInto('categories')
      .values({
        tenant_id: tenantId,
        name: dto.name,
        slug: dto.slug || this.generateSlug(dto.name),
        description: dto.description || null,
        image_url: dto.imageUrl || null,
        parent_id: dto.parentId || null,
        display_order: dto.displayOrder || null,
        is_active: dto.isActive ?? true,
      })
      .returningAll()
      .executeTakeFirstOrThrow();
  }

  /**
   * Update category
   */
  async update(id: number, dto: UpdateCategoryDto, tenantId: number) {
    const updateData: any = {};

    if (dto.name !== undefined) updateData.name = dto.name;
    if (dto.slug !== undefined) updateData.slug = dto.slug;
    if (dto.description !== undefined) updateData.description = dto.description;
    if (dto.imageUrl !== undefined) updateData.image_url = dto.imageUrl;
    if (dto.parentId !== undefined) updateData.parent_id = dto.parentId;
    if (dto.displayOrder !== undefined) updateData.display_order = dto.displayOrder;
    if (dto.isActive !== undefined) updateData.is_active = dto.isActive;

    updateData.updated_at = new Date();

    return this.db
      .updateTable('categories')
      .set(updateData)
      .where('id', '=', id)
      .where('tenant_id', '=', tenantId)
      .where('deleted_at', 'is', null)
      .returningAll()
      .executeTakeFirst();
  }

  /**
   * Soft delete category
   */
  async delete(id: number, tenantId: number) {
    return this.db
      .updateTable('categories')
      .set({ deleted_at: new Date() })
      .where('id', '=', id)
      .where('tenant_id', '=', tenantId)
      .where('deleted_at', 'is', null)
      .returningAll()
      .executeTakeFirst();
  }

  /**
   * Generate URL-friendly slug from name
   */
  private generateSlug(name: string): string {
    return name
      .toLowerCase()
      .trim()
      .replace(/[^\w\s-]/g, '')
      .replace(/[\s_-]+/g, '-')
      .replace(/^-+|-+$/g, '');
  }
}
