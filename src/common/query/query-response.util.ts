import { PaginationMeta } from './pagination.util';

export interface PaginatedResponse<T> {
  data: T[];
  pagination: PaginationMeta;
}

export function buildPaginatedResponse<T>(
  data: T[],
  pagination: PaginationMeta,
): PaginatedResponse<T> {
  return { data, pagination };
}
