import { BadRequestException } from '@nestjs/common';
import { ParsedOrderBy } from '@Common/query/parsed-query.types';
import { applyCatalogLifecycleFilter } from '@Common/utils/catalog-lifecycle';
import {
  CATEGORY_QUERY_CONFIG,
  CATEGORY_SEARCH_COLUMNS,
  getCategorySortDefinitionByColumn,
} from '../constants/category-query.config';
import { normalizeSearchTerm, toIlikePattern } from '@Common/query/search.util';
import { CategoryListQueryContext } from './category-list-query.resolver';

type CategoryListQueryBuilder = {
  where: (...args: unknown[]) => CategoryListQueryBuilder;
  orderBy: (...args: unknown[]) => CategoryListQueryBuilder;
};

/**
 * Applies lifecycle and search only.
 * Sort is intentionally excluded so COUNT queries are not coupled to ORDER BY.
 */
export function applyCategoryListFilters<T extends CategoryListQueryBuilder>(
  query: T,
  context: CategoryListQueryContext,
): T {
  let next = applyCatalogLifecycleFilter(
    query,
    context.lifecycleStatus,
    CATEGORY_QUERY_CONFIG.lifecycle,
  ) as T;

  return applyCategorySearch(next, context.search);
}

/** Applies sort to an already-filtered listing query (data query only). */
export function applyCategoryListOrderBy<T extends CategoryListQueryBuilder>(
  query: T,
  context: CategoryListQueryContext,
): T {
  return applyCategoryOrderBy(query, context.parsedQuery.orderBy);
}

function applyCategorySearch<T extends CategoryListQueryBuilder>(
  query: T,
  search?: string,
): T {
  const term = normalizeSearchTerm(search);
  if (!term) {
    return query;
  }

  const pattern = toIlikePattern(term);
  return query.where((eb: any) =>
    eb.or(CATEGORY_SEARCH_COLUMNS.map((column) => eb(column, 'ilike', pattern))),
  ) as T;
}

function applyCategoryOrderBy<T extends CategoryListQueryBuilder>(
  query: T,
  orderBy: ParsedOrderBy | null,
): T {
  const resolved = orderBy ?? {
    field: CATEGORY_QUERY_CONFIG.defaultSort.dbColumn,
    direction: CATEGORY_QUERY_CONFIG.defaultSort.direction,
  };

  const definition = getCategorySortDefinitionByColumn(resolved.field);
  if (!definition) {
    throw new BadRequestException(`Unsupported sort field "${resolved.field}".`);
  }

  if (definition.dbColumn === 'display_order') {
    return query
      .orderBy('display_order', resolved.direction)
      .orderBy('name', 'asc') as T;
  }

  return query.orderBy(definition.dbColumn, resolved.direction) as T;
}
