import { Injectable, Inject } from '@nestjs/common';
import { Kysely, Transaction } from 'kysely';
import { DATABASE_CONNECTION } from '@DataAccess/database.constants';
import { DB } from '@DataAccess/database.types';
import { BaseRepository } from '@DataAccess/base.repository';
import { CreateCategoryDto } from './dto/create-category.dto';
import { UpdateCategoryDto } from './dto/update-category.dto';
import {
  applyCatalogLifecycleFilter,
  CatalogLifecycleStatus,
  toCatalogResponse,
} from '@Common/utils/catalog-lifecycle';
import { buildPaginationMeta } from '@Common/query/pagination.util';
import { CategoryListQueryContext } from './query/category-list-query.resolver';
import {
  applyCategoryListFilters,
  applyCategoryListOrderBy,
} from './query/category-query.translator';

type DbOrTrx = Kysely<DB> | Transaction<DB>;

@Injectable()
export class CategoriesRepository extends BaseRepository {
  constructor(@Inject(DATABASE_CONNECTION) db: Kysely<DB>) {
    super(db);
  }

  async search(context: CategoryListQueryContext) {
    const { parsedQuery } = context;

    const filtered = applyCategoryListFilters(
      this.db
        .selectFrom('categories')
        .where('tenant_id', '=', this.tenantId),
      context,
    );

    const countRow = await filtered
      .select((eb) => eb.fn.count<number>('id').as('total'))
      .executeTakeFirst();
    const total = Number(countRow?.total ?? 0);

    const rows = await applyCategoryListOrderBy(filtered, context)
      .selectAll()
      .limit(parsedQuery.pageSize)
      .offset(context.offset)
      .execute();

    return {
      rows: rows.map((row) => toCatalogResponse(row)),
      pagination: buildPaginationMeta(parsedQuery.page, parsedQuery.pageSize, total),
    };
  }

  async findAll(status: CatalogLifecycleStatus = 'active') {
    let query = this.db
      .selectFrom('categories')
      .selectAll()
      .where('tenant_id', '=', this.tenantId);

    query = applyCatalogLifecycleFilter(query, status);

    const rows = await query
      .orderBy('display_order', 'asc')
      .orderBy('name', 'asc')
      .execute();

    return rows.map((row) => toCatalogResponse(row));
  }

  async findById(id: number) {
    const row = await this.db
      .selectFrom('categories')
      .selectAll()
      .where('id', '=', id)
      .where('tenant_id', '=', this.tenantId)
      .executeTakeFirst();

    return row ? toCatalogResponse(row) : undefined;
  }

  async findBySlug(slug: string) {
    let query = this.db
      .selectFrom('categories')
      .selectAll()
      .where('slug', '=', slug)
      .where('tenant_id', '=', this.tenantId);

    query = applyCatalogLifecycleFilter(query, 'active');

    const row = await query.executeTakeFirst();
    return row ? toCatalogResponse(row) : undefined;
  }

  async findChildren(parentId: number, status: CatalogLifecycleStatus = 'active') {
    let query = this.db
      .selectFrom('categories')
      .selectAll()
      .where('parent_id', '=', parentId)
      .where('tenant_id', '=', this.tenantId);

    query = applyCatalogLifecycleFilter(query, status);

    const rows = await query
      .orderBy('display_order', 'asc')
      .orderBy('name', 'asc')
      .execute();

    return rows.map((row) => toCatalogResponse(row));
  }

  async create(dto: CreateCategoryDto, brandIds?: number[]) {
    return this.db.transaction().execute(async (trx) => {
      const row = await trx
        .insertInto('categories')
        .values({
          tenant_id: this.tenantId,
          name: dto.name,
          slug: dto.slug || this.generateSlug(dto.name),
          description: dto.description || null,
          image_url: dto.imageUrl || null,
          parent_id: dto.parentId || null,
          display_order: dto.displayOrder || null,
          is_active: dto.isActive ?? true,
          deleted_at: null,
        })
        .returningAll()
        .executeTakeFirstOrThrow();

      if (brandIds !== undefined) {
        await this.syncBrandLinksInTrx(trx, row.id, brandIds);
      }

      return toCatalogResponse(row);
    });
  }

  async update(id: number, dto: UpdateCategoryDto, brandIds?: number[]) {
    return this.db.transaction().execute(async (trx) => {
      const updateData: Record<string, unknown> = {};

      if (dto.name !== undefined) updateData.name = dto.name;
      if (dto.slug !== undefined) updateData.slug = dto.slug;
      if (dto.description !== undefined) updateData.description = dto.description;
      if (dto.imageUrl !== undefined) updateData.image_url = dto.imageUrl;
      if (dto.parentId !== undefined) updateData.parent_id = dto.parentId;
      if (dto.displayOrder !== undefined) updateData.display_order = dto.displayOrder;
      if (dto.isActive !== undefined) updateData.is_active = dto.isActive;

      updateData.updated_at = new Date();

      const row = await applyCatalogLifecycleFilter(
        trx
          .updateTable('categories')
          .set(updateData)
          .where('id', '=', id)
          .where('tenant_id', '=', this.tenantId),
        'active',
      )
        .returningAll()
        .executeTakeFirst();

      if (!row) {
        return undefined;
      }

      if (brandIds !== undefined) {
        await this.syncBrandLinksInTrx(trx, id, brandIds);
      }

      return toCatalogResponse(row);
    });
  }

  /** @deprecated Use create/update with brandIds in the same transaction. */
  async syncBrandLinks(categoryId: number, brandIds: number[]) {
    return this.db.transaction().execute(async (trx) => {
      await this.syncBrandLinksInTrx(trx, categoryId, brandIds);
    });
  }

  private async syncBrandLinksInTrx(trx: DbOrTrx, categoryId: number, brandIds: number[]) {
    await trx
      .deleteFrom('category_brands')
      .where('category_id', '=', categoryId)
      .execute();

    if (!brandIds.length) return;

    await trx
      .insertInto('category_brands')
      .values(
        brandIds.map((brandId) => ({
          tenant_id: this.tenantId,
          category_id: categoryId,
          brand_id: brandId,
        })),
      )
      .execute();
  }

  async archive(id: number) {
    const row = await applyCatalogLifecycleFilter(
      this.db
        .updateTable('categories')
        .set({ deleted_at: new Date(), updated_at: new Date() })
        .where('id', '=', id)
        .where('tenant_id', '=', this.tenantId),
      'active',
    )
      .returningAll()
      .executeTakeFirst();

    return row ? toCatalogResponse(row) : undefined;
  }

  async restore(id: number) {
    const row = await this.db
      .updateTable('categories')
      .set({
        deleted_at: null,
        is_active: true,
        updated_at: new Date(),
      })
      .where('id', '=', id)
      .where('tenant_id', '=', this.tenantId)
      .where('deleted_at', 'is not', null)
      .returningAll()
      .executeTakeFirst();

    return row ? toCatalogResponse(row) : undefined;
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
