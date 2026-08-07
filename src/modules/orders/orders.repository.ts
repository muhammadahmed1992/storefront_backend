import { Injectable, Inject } from '@nestjs/common';
import { Kysely, sql } from 'kysely';
import { DATABASE_CONNECTION } from '@DataAccess/database.constants';
import { DB } from '@DataAccess/database.types';
import { BaseRepository } from '@DataAccess/base.repository';
import { buildPaginationMeta } from '@Common/query/pagination.util';
import { REVENUE_ELIGIBLE_STATUS_ID } from '@Common/utils/order-revenue.util';
import { ORDER_LIST_SELECT } from './constants/order-query.config';
import {
  applyOrderListFilters,
  applyOrderListOrderBy,
} from './query/order-query.translator';
import { OrderListQueryContext } from './query/order-list-query.resolver';

export interface OrderFinancialSummaryRow {
  grossRevenue: number;
  completedOrderCount: number;
}

export interface OrderRevenueMonthRow {
  monthKey: string;
  label: string;
  revenue: number;
  orderCount: number;
}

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

  /** Derived revenue metrics — completed (delivered) orders only. */
  async getFinancialSummary(): Promise<OrderFinancialSummaryRow> {
    const row = await this.db
      .selectFrom('orders as o')
      .select((eb) => [
        eb.fn
          .sum<number>(sql<string>`CAST(o.total_amount AS DECIMAL)`)
          .as('gross_revenue'),
        eb.fn.count<number>('o.id').as('completed_order_count'),
      ])
      .where('o.tenant_id', '=', this.tenantId)
      .where('o.status_id', '=', REVENUE_ELIGIBLE_STATUS_ID)
      .executeTakeFirst();

    return {
      grossRevenue: Number(row?.gross_revenue ?? 0),
      completedOrderCount: Number(row?.completed_order_count ?? 0),
    };
  }

  /** Monthly revenue from completed orders (never stored — always derived). */
  async getRevenueByMonth(monthCount = 6): Promise<OrderRevenueMonthRow[]> {
    const start = new Date();
    start.setUTCDate(1);
    start.setUTCHours(0, 0, 0, 0);
    start.setUTCMonth(start.getUTCMonth() - (monthCount - 1));

    const rows = await this.db
      .selectFrom('orders as o')
      .select([
        sql<string>`TO_CHAR(DATE_TRUNC('month', COALESCE(o.delivered_at, o.created_at)), 'YYYY-MM')`.as(
          'month_key',
        ),
        sql<number>`COALESCE(SUM(CAST(o.total_amount AS DECIMAL)), 0)`.as('revenue'),
        sql<number>`COUNT(*)`.as('order_count'),
      ])
      .where('o.tenant_id', '=', this.tenantId)
      .where('o.status_id', '=', REVENUE_ELIGIBLE_STATUS_ID)
      .where(sql`COALESCE(o.delivered_at, o.created_at)`, '>=', start)
      .groupBy(sql`DATE_TRUNC('month', COALESCE(o.delivered_at, o.created_at))`)
      .orderBy(sql`DATE_TRUNC('month', COALESCE(o.delivered_at, o.created_at))`, 'asc')
      .execute();

    return rows.map((row) => {
      const monthKey = String(row.month_key || '');
      const [year, month] = monthKey.split('-').map((part) => Number(part));
      const label = Number.isFinite(year) && Number.isFinite(month)
        ? new Date(Date.UTC(year, month - 1, 1)).toLocaleDateString('en-PK', {
            month: 'short',
            year: 'numeric',
          })
        : monthKey;

      return {
        monthKey,
        label,
        revenue: Number(row.revenue ?? 0),
        orderCount: Number(row.order_count ?? 0),
      };
    });
  }

  private buildListBaseQuery() {
    return this.db
      .selectFrom('orders as o')
      .innerJoin('users as u', 'u.id', 'o.user_id')
      .leftJoin('order_status as os', 'os.id', 'o.status_id')
      .leftJoin('addresses as da', 'da.id', 'o.delivery_address_id')
      .where('o.tenant_id', '=', this.tenantId);
  }
}
