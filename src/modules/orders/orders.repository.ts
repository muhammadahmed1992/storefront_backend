import { Injectable, Inject } from '@nestjs/common';
import { Kysely } from 'kysely';
import { DATABASE_CONNECTION } from '@DataAccess/database.constants';
import { DB } from '@DataAccess/database.types';
import { BaseRepository } from '@DataAccess/base.repository';
import { buildPaginationMeta } from '@Common/query/pagination.util';
import { ORDER_LIST_SELECT } from './constants/order-query.config';
import {
  applyOrderListFilters,
  applyOrderListOrderBy,
} from './query/order-query.translator';
import { OrderListQueryContext } from './query/order-list-query.resolver';

@Injectable()
export class OrdersRepository extends BaseRepository {
  constructor(@Inject(DATABASE_CONNECTION) db: Kysely<DB>) {
    super(db);
  }

  async search(context: OrderListQueryContext) {
    const { parsedQuery } = context;

    const filtered = applyOrderListFilters(this.buildListBaseQuery(), context);

    const countRow = await filtered
      .select((eb) => eb.fn.count<number>('o.id').as('total'))
      .executeTakeFirst();
    const total = Number(countRow?.total ?? 0);

    const rows = await applyOrderListOrderBy(filtered, context)
      .select([...ORDER_LIST_SELECT])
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
      .selectFrom('orders as o')
      .innerJoin('users as u', 'u.id', 'o.user_id')
      .leftJoin('order_status as os', 'os.id', 'o.status_id')
      .where('o.tenant_id', '=', this.tenantId);
  }
}
