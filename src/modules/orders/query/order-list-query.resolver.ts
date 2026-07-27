import { ParsedQuery } from '@Common/query/parsed-query.types';
import { OrderListQueryDto } from '../dto/order-list-query.dto';
import { ORDER_QUERY_CONFIG } from '../constants/order-query.config';
import { resolveListPagination } from '@Common/query/list-query.resolver.util';

export interface OrderListQueryContext {
  parsedQuery: ParsedQuery;
  offset: number;
}

/** Maps pipe ParsedQuery into order list context (fixed default sort). */
export function resolveOrderListQuery(
  _dto: OrderListQueryDto,
  pipeParsed?: ParsedQuery,
): OrderListQueryContext {
  const { page, pageSize, offset } = resolveListPagination(pipeParsed);

  return {
    parsedQuery: {
      page,
      pageSize,
      where: {
        and: pipeParsed?.where.and ?? [],
        or: pipeParsed?.where.or ?? [],
      },
      orderBy: {
        field: ORDER_QUERY_CONFIG.defaultSort.dbColumn,
        direction: ORDER_QUERY_CONFIG.defaultSort.direction,
      },
    },
    offset,
  };
}
