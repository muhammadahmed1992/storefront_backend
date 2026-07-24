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

/** Default first-paint all-products listing query (matches storefront DEFAULT_PAGE_SIZE = 12). */
export function buildProductsHubParsedQuery(
  options: { page?: number; pageSize?: number } = {},
): ParsedQuery {
  return {
    page: options.page ?? 1,
    pageSize: options.pageSize ?? 12,
    where: { and: [], or: [] },
    orderBy: { field: 'created_at', direction: 'desc' },
    search: undefined,
  };
}

/** Default first-paint category listing query (matches storefront DEFAULT_PAGE_SIZE = 12). */
export function buildCategoryProductsParsedQuery(
  categoryId: number,
  options: { page?: number; pageSize?: number } = {},
): ParsedQuery {
  return {
    page: options.page ?? 1,
    pageSize: options.pageSize ?? 12,
    where: {
      and: [{ field: 'categoryId', operator: 'eq', value: categoryId }],
      or: [],
    },
    orderBy: { field: 'created_at', direction: 'desc' },
    search: undefined,
  };
}

/** Default first-paint brand listing query (matches storefront DEFAULT_PAGE_SIZE = 12). */
export function buildBrandProductsParsedQuery(
  brandId: number,
  options: { page?: number; pageSize?: number } = {},
): ParsedQuery {
  return {
    page: options.page ?? 1,
    pageSize: options.pageSize ?? 12,
    where: {
      and: [{ field: 'brandId', operator: 'eq', value: brandId }],
      or: [],
    },
    orderBy: { field: 'created_at', direction: 'desc' },
    search: undefined,
  };
}

export function buildProductBySlugParsedQuery(slug: string): ParsedQuery {
  return {
    page: 1,
    pageSize: 1,
    where: {
      and: [{ field: 'slug', operator: 'eq', value: slug }],
      or: [],
    },
    orderBy: null,
    search: undefined,
  };
}

export function buildRelatedProductsParsedQuery(
  filter: { categoryId?: number; brandId?: number },
  pageSize = 8,
): ParsedQuery {
  const and: ParsedQuery['where']['and'] = [];
  if (filter.categoryId) {
    and.push({ field: 'categoryId', operator: 'eq', value: filter.categoryId });
  }
  if (filter.brandId) {
    and.push({ field: 'brandId', operator: 'eq', value: filter.brandId });
  }
  return {
    page: 1,
    pageSize,
    where: { and, or: [] },
    orderBy: { field: 'created_at', direction: 'desc' },
    search: undefined,
  };
}
