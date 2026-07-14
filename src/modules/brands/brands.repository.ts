import { Injectable, Inject } from '@nestjs/common';
import { Kysely } from 'kysely';
import { DATABASE_CONNECTION } from '@DataAccess/database.constants';
import { DB } from '@DataAccess/database.types';
import { BaseRepository } from '@DataAccess/base.repository';
import { CreateBrandDto } from './dto/create-brand.dto';
import { UpdateBrandDto } from './dto/update-brand.dto';
import {
  applyCatalogLifecycleFilter,
  CatalogLifecycleStatus,
  parseCatalogLifecycleFilter,
  toCatalogResponse,
} from '@Common/utils/catalog-lifecycle';
import { BrandListQueryDto, BRAND_SORT_FIELDS } from './dto/brand-list-query.dto';
import { normalizePagination, buildPaginationMeta } from '@Common/query/pagination.util';
import { resolveSort } from '@Common/query/sorting.util';
import { applySearchFilter } from '@Common/query/search.util';

@Injectable()
export class BrandsRepository extends BaseRepository {
  constructor(@Inject(DATABASE_CONNECTION) db: Kysely<DB>) {
    super(db);
  }

  async search(query: BrandListQueryDto) {
    const status = parseCatalogLifecycleFilter(query.status);
    const { page, limit, offset } = normalizePagination(query.page, query.limit);
    const sort = resolveSort(query.sort, query.order, BRAND_SORT_FIELDS, 'name', 'asc');

    let base = this.db
      .selectFrom('brands')
      .where('tenant_id', '=', this.tenantId);

    base = applyCatalogLifecycleFilter(base, status, { supportsInactive: false });

    base = applySearchFilter(base, query.search, (q, pattern) =>
      q.where((eb) =>
        eb.or([
          eb('name', 'ilike', pattern),
          eb('slug', 'ilike', pattern),
          eb('description', 'ilike', pattern),
        ]),
      ),
    );

    const countRow = await base
      .select((eb) => eb.fn.count<number>('id').as('total'))
      .executeTakeFirst();
    const total = Number(countRow?.total ?? 0);

    const rows = await base
      .selectAll()
      .orderBy(sort.field as 'name', sort.order)
      .limit(limit)
      .offset(offset)
      .execute();

    return {
      rows: rows.map((row) => toCatalogResponse(row, false)),
      pagination: buildPaginationMeta(page, limit, total),
    };
  }

  async findAll(status: CatalogLifecycleStatus = 'active') {
    let query = this.db
      .selectFrom('brands')
      .selectAll()
      .where('tenant_id', '=', this.tenantId);

    query = applyCatalogLifecycleFilter(query, status, { supportsInactive: false });

    const rows = await query.orderBy('name', 'asc').execute();
    return rows.map((row) => toCatalogResponse(row, false));
  }

  async findById(id: number) {
    const row = await this.db
      .selectFrom('brands')
      .selectAll()
      .where('id', '=', id)
      .where('tenant_id', '=', this.tenantId)
      .executeTakeFirst();

    return row ? toCatalogResponse(row, false) : undefined;
  }

  async findBySlug(slug: string) {
    let query = this.db
      .selectFrom('brands')
      .selectAll()
      .where('slug', '=', slug)
      .where('tenant_id', '=', this.tenantId);

    query = applyCatalogLifecycleFilter(query, 'active', { supportsInactive: false });

    const row = await query.executeTakeFirst();
    return row ? toCatalogResponse(row, false) : undefined;
  }

  async create(dto: CreateBrandDto) {
    const row = await this.db
      .insertInto('brands')
      .values({
        tenant_id: this.tenantId,
        name: dto.name,
        slug: dto.slug || this.generateSlug(dto.name),
        description: dto.description || null,
        logo_url: dto.logoUrl || null,
        deleted_at: null,
      })
      .returningAll()
      .executeTakeFirstOrThrow();

    return toCatalogResponse(row, false);
  }

  async update(id: number, dto: UpdateBrandDto) {
    const updateData: Record<string, unknown> = {};

    if (dto.name !== undefined) updateData.name = dto.name;
    if (dto.slug !== undefined) updateData.slug = dto.slug;
    if (dto.description !== undefined) updateData.description = dto.description;
    if (dto.logoUrl !== undefined) updateData.logo_url = dto.logoUrl;

    const row = await applyCatalogLifecycleFilter(
      this.db
        .updateTable('brands')
        .set(updateData)
        .where('id', '=', id)
        .where('tenant_id', '=', this.tenantId),
      'active',
      { supportsInactive: false },
    )
      .returningAll()
      .executeTakeFirst();

    return row ? toCatalogResponse(row, false) : undefined;
  }

  async archive(id: number) {
    const row = await applyCatalogLifecycleFilter(
      this.db
        .updateTable('brands')
        .set({ deleted_at: new Date() })
        .where('id', '=', id)
        .where('tenant_id', '=', this.tenantId),
      'active',
      { supportsInactive: false },
    )
      .returningAll()
      .executeTakeFirst();

    return row ? toCatalogResponse(row, false) : undefined;
  }

  async restore(id: number) {
    const row = await this.db
      .updateTable('brands')
      .set({ deleted_at: null })
      .where('id', '=', id)
      .where('tenant_id', '=', this.tenantId)
      .where('deleted_at', 'is not', null)
      .returningAll()
      .executeTakeFirst();

    return row ? toCatalogResponse(row, false) : undefined;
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
