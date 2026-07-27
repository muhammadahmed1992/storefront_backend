import { Injectable, Inject } from '@nestjs/common';
import { Kysely } from 'kysely';
import { DATABASE_CONNECTION } from '@DataAccess/database.constants';
import { DB } from '@DataAccess/database.types';
import { BaseRepository } from '@DataAccess/base.repository';
import { buildPaginationMeta } from '@Common/query/pagination.util';
import {
  applyPromoListFilters,
  applyPromoListOrderBy,
} from './query/promo-query.translator';
import { PromoListQueryContext } from './query/promo-list-query.resolver';

@Injectable()
export class PromotionsRepository extends BaseRepository {
  constructor(@Inject(DATABASE_CONNECTION) db: Kysely<DB>) {
    super(db);
  }

  async search(context: PromoListQueryContext) {
    const { parsedQuery } = context;

    const filtered = applyPromoListFilters(this.buildListBaseQuery(), context);

    const countRow = await filtered
      .select((eb) => eb.fn.count<number>('id').as('total'))
      .executeTakeFirst();
    const total = Number(countRow?.total ?? 0);

    const rows = await applyPromoListOrderBy(filtered, context)
      .selectAll()
      .limit(parsedQuery.pageSize)
      .offset(context.offset)
      .execute();

    return {
      rows,
      pagination: buildPaginationMeta(parsedQuery.page, parsedQuery.pageSize, total),
    };
  }

  private buildListBaseQuery() {
    return this.db
      .selectFrom('promo_codes')
      .where('tenant_id', '=', this.tenantId);
  }
}
