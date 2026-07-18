import { ListQueryDto } from '@Common/query/list-query.dto';

/** Pagination-only list query for GET /orders (sort/search/filters are ignored). */
export class OrderListQueryDto extends ListQueryDto {}
