import { DEFAULT_LIMIT, DEFAULT_PAGE, MAX_LIMIT } from './list-query.dto';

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

export function normalizePagination(
  page?: number,
  limit?: number,
  legacyPageSize?: number,
): PaginationParams {
  const resolvedPage = page && page > 0 ? page : DEFAULT_PAGE;
  const rawLimit = limit ?? legacyPageSize ?? DEFAULT_LIMIT;
  const resolvedLimit = Math.min(MAX_LIMIT, Math.max(1, rawLimit));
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
