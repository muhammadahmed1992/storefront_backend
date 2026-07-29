import { expressionBuilder, sql } from 'kysely';
import { DB } from '@DataAccess/database.types';
import { ParsedQuery } from '@Common/query/parsed-query.types';
import { REVENUE_ELIGIBLE_STATUS_ID } from '@Common/utils/order-revenue.util';

export const PRODUCT_SALES_COUNT_ALIAS = 'psc';

export interface ProductSalesCountContext {
  tenantId: number;
}

/** Units sold per product from revenue-eligible (delivered) orders. */
export function buildProductSalesCountSubquery(ctx: ProductSalesCountContext) {
  return expressionBuilder<DB>()
    .selectFrom('order_items as oi_sc')
    .innerJoin('orders as o_sc', 'o_sc.id', 'oi_sc.order_id')
    .select([
      'oi_sc.product_id',
      sql<number>`COALESCE(SUM(${sql.ref('oi_sc.quantity')}), 0)`.as('total_sold'),
    ])
    .where('o_sc.tenant_id', '=', ctx.tenantId)
    .where('o_sc.status_id', '=', REVENUE_ELIGIBLE_STATUS_ID)
    .groupBy('oi_sc.product_id')
    .as(PRODUCT_SALES_COUNT_ALIAS);
}

export function needsProductSalesJoin(parsedQuery: ParsedQuery): boolean {
  return parsedQuery.orderBy?.field === 'sales_count';
}

export const PRODUCT_SALES_COUNT_COLUMN =
  `${PRODUCT_SALES_COUNT_ALIAS}.total_sold` as const;
