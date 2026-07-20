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
  toCatalogResponse,
} from '@Common/utils/catalog-lifecycle';
import { buildPaginationMeta } from '@Common/query/pagination.util';
import { BrandListQueryContext } from './query/brand-list-query.resolver';
import {
  applyBrandListFilters,
  applyBrandListOrderBy,
} from './query/brand-query.translator';

@Injectable()
export class BrandsRepository extends BaseRepository {
  constructor(@Inject(DATABASE_CONNECTION) db: Kysely<DB>) {
    super(db);
  }

  async search(context: BrandListQueryContext) {
    const { parsedQuery } = context;

    const filtered = applyBrandListFilters(
      this.db
        .selectFrom('brands')
        .where('tenant_id', '=', this.tenantId),
      context,
    );

    const countRow = await filtered
      .select((eb) => eb.fn.count<number>('id').as('total'))
      .executeTakeFirst();
    const total = Number(countRow?.total ?? 0);

    const rows = await applyBrandListOrderBy(filtered, context)
      .selectAll()
      .limit(parsedQuery.pageSize)
      .offset(context.offset)
      .execute();

    return {
      rows: rows.map((row) => toCatalogResponse(row, false)),
      pagination: buildPaginationMeta(parsedQuery.page, parsedQuery.pageSize, total),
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
    return this.db.transaction().execute(async (trx) => {
      const row = await applyCatalogLifecycleFilter(
        trx
          .updateTable('brands')
          .set({ deleted_at: new Date() })
          .where('id', '=', id)
          .where('tenant_id', '=', this.tenantId),
        'active',
        { supportsInactive: false },
      )
        .returningAll()
        .executeTakeFirst();

      if (!row) return undefined;

      await trx
        .deleteFrom('category_brands')
        .where('tenant_id', '=', this.tenantId)
        .where('brand_id', '=', id)
        .execute();

      await trx
        .deleteFrom('campaign_targets')
        .where('tenant_id', '=', this.tenantId)
        .where('target_type', '=', 'brand')
        .where('target_id', '=', id)
        .execute();

      return toCatalogResponse(row, false);
    });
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
