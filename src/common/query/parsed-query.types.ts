export const FILTER_OPERATORS = [
  'eq',
  'ne',
  'gt',
  'gte',
  'lt',
  'lte',
  'contains',
  'startsWith',
  'endsWith',
  'in',
  'notIn',
] as const;

export type FilterOperator = (typeof FILTER_OPERATORS)[number];

export const SORT_DIRECTIONS = ['asc', 'desc'] as const;
export type SortDirection = (typeof SORT_DIRECTIONS)[number];

export type ParsedFilterScalar = string | number | boolean | Date;
export type ParsedFilterValue = ParsedFilterScalar | ParsedFilterScalar[];

export interface ParsedFieldFilter {
  field: string;
  operator: FilterOperator;
  value: ParsedFilterValue;
}

export interface ParsedWhereClause {
  and: ParsedFieldFilter[];
  or: ParsedFieldFilter[][];
}

export interface ParsedOrderBy {
  field: string;
  direction: SortDirection;
}

export interface ParsedQuery {
  page: number;
  pageSize: number;
  where: ParsedWhereClause;
  orderBy: ParsedOrderBy | null;
  search?: string;
}

/** Query keys owned by ParseQueryPipe — never validated on list DTOs. */
export const PARSED_QUERY_PARAM_KEYS = [
  'page',
  'pageSize',
  'sortBy',
  'sortDir',
  'filter',
  'search',
] as const;

export const PARSED_QUERY_REQUEST_KEY = 'parsedQuery';

export const DEFAULT_PARSED_PAGE = 1;
export const DEFAULT_PARSED_PAGE_SIZE = 20;
export const MAX_PARSED_PAGE_SIZE = 100;
