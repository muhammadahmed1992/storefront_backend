import { ORDER_QUERY_CONFIG } from '../constants/order-query.config';
import { OrderListQueryContext } from './order-list-query.resolver';

type OrderListQueryBuilder = {
  orderBy: (...args: unknown[]) => OrderListQueryBuilder;
};

/** No-op filter pass-through; orders listing is pagination-only. */
export function applyOrderListFilters<T>(query: T, _context: OrderListQueryContext): T {
  return query;
}

/** Applies fixed sort to the listing query (data query only). */
export function applyOrderListOrderBy<T extends OrderListQueryBuilder>(
  query: T,
  _context: OrderListQueryContext,
): T {
  const { dbColumn, direction, tableAlias } = ORDER_QUERY_CONFIG.defaultSort;
  return query.orderBy(`${tableAlias}.${dbColumn}`, direction) as T;
}
