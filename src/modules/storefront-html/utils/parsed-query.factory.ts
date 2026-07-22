import { ParsedQuery } from '@Common/query/parsed-query.types';

export function buildParsedQuery(options: {
  page?: number;
  pageSize?: number;
  sortBy?: string;
  sortDir?: 'asc' | 'desc';
}): ParsedQuery {
  const sortBy = options.sortBy?.trim();
  return {
    page: options.page ?? 1,
    pageSize: options.pageSize ?? 20,
    where: { and: [], or: [] },
    orderBy: sortBy
      ? { field: sortBy, direction: options.sortDir ?? 'asc' }
      : null,
    search: undefined,
  };
}
