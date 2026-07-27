import { DEFAULT_PAGE, DEFAULT_PAGE_SIZE, MAX_PAGE_SIZE } from './list-query.dto';

export interface PaginationParams {
  page: number;
  limit: number;
  offset: number;
}

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  hasNext: boolean;
  hasPrevious: boolean;
}

export function normalizePagination(page?: number, pageSize?: number): PaginationParams {
  const resolvedPage = page && page > 0 ? page : DEFAULT_PAGE;
  const rawPageSize = pageSize ?? DEFAULT_PAGE_SIZE;
  const resolvedLimit = Math.min(MAX_PAGE_SIZE, Math.max(1, rawPageSize));
  const offset = (resolvedPage - 1) * resolvedLimit;

  return {
    page: resolvedPage,
    limit: resolvedLimit,
    offset,
  };
}

export function buildPaginationMeta(
  page: number,
  limit: number,
  total: number,
): PaginationMeta {
  const totalPages = total > 0 ? Math.ceil(total / limit) : 0;

  return {
    page,
    limit,
    total,
    totalPages,
    hasNext: page < totalPages,
    hasPrevious: page > 1 && totalPages > 0,
  };
}
