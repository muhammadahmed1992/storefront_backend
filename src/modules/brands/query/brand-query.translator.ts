import { BadRequestException } from '@nestjs/common';
import { ParsedOrderBy } from '@Common/query/parsed-query.types';
import { applyCatalogLifecycleFilter } from '@Common/utils/catalog-lifecycle';
import {
  BRAND_QUERY_CONFIG,
  BRAND_SEARCH_COLUMNS,
  getBrandSortDefinitionByColumn,
} from '../constants/brand-query.config';
import { normalizeSearchTerm, toIlikePattern } from '@Common/query/search.util';
import { BrandListQueryContext } from './brand-list-query.resolver';

type BrandListQueryBuilder = {
  where: (...args: unknown[]) => BrandListQueryBuilder;
  orderBy: (...args: unknown[]) => BrandListQueryBuilder;
};

/**
 * Applies lifecycle and search only.
 * Sort is intentionally excluded so COUNT queries are not coupled to ORDER BY.
 */
export function applyBrandListFilters<T extends BrandListQueryBuilder>(
  query: T,
  context: BrandListQueryContext,
): T {
  let next = applyCatalogLifecycleFilter(
    query,
    context.lifecycleStatus,
    BRAND_QUERY_CONFIG.lifecycle,
  ) as T;

  return applyBrandSearch(next, context.search);
}

/** Applies sort to an already-filtered listing query (data query only). */
export function applyBrandListOrderBy<T extends BrandListQueryBuilder>(
  query: T,
  context: BrandListQueryContext,
): T {
  return applyBrandOrderBy(query, context.parsedQuery.orderBy);
}

function applyBrandSearch<T extends BrandListQueryBuilder>(
  query: T,
  search?: string,
): T {
  const term = normalizeSearchTerm(search);
  if (!term) {
    return query;
  }

  const pattern = toIlikePattern(term);
  return query.where((eb: any) =>
    eb.or(BRAND_SEARCH_COLUMNS.map((column) => eb(column, 'ilike', pattern))),
  ) as T;
}

function applyBrandOrderBy<T extends BrandListQueryBuilder>(
  query: T,
  orderBy: ParsedOrderBy | null,
): T {
  const resolved = orderBy ?? {
    field: BRAND_QUERY_CONFIG.defaultSort.dbColumn,
    direction: BRAND_QUERY_CONFIG.defaultSort.direction,
  };

  const definition = getBrandSortDefinitionByColumn(resolved.field);
  if (!definition) {
    throw new BadRequestException(`Unsupported sort field "${resolved.field}".`);
  }

  return query.orderBy(definition.dbColumn, resolved.direction) as T;
}
