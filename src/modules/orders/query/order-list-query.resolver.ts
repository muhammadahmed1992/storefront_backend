import { ParsedQuery } from '@Common/query/parsed-query.types';
import { normalizePagination } from '@Common/query/pagination.util';
import { OrderListQueryDto } from '../dto/order-list-query.dto';
import { ORDER_QUERY_CONFIG } from '../constants/order-query.config';

export interface OrderListQueryContext {
  parsedQuery: ParsedQuery;
  offset: number;
}

/** Maps validated DTO into a pagination-only ParsedQuery with fixed sort. */
export function resolveOrderListQuery(
  dto: OrderListQueryDto,
  _pipeParsed?: ParsedQuery,
): OrderListQueryContext {
  const { page, limit } = normalizePagination(dto.page, dto.limit);

  return {
    parsedQuery: {
      page,
      pageSize: limit,
      where: {
        and: [],
        or: [],
      },
      orderBy: {
        field: ORDER_QUERY_CONFIG.defaultSort.dbColumn,
        direction: ORDER_QUERY_CONFIG.defaultSort.direction,
      },
    },
    offset: (page - 1) * limit,
  };
}
