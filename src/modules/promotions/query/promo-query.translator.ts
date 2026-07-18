import { BadRequestException } from '@nestjs/common';
import { ParsedOrderBy } from '@Common/query/parsed-query.types';
import { applyCatalogLifecycleFilter } from '@Common/utils/marketing-lifecycle';
import {
  getPromoSortDefinitionByColumn,
  PROMO_QUERY_CONFIG,
  PROMO_SEARCH_COLUMNS,
} from '../constants/promo-query.config';
import { normalizeSearchTerm, toIlikePattern } from '@Common/query/search.util';
import { PromoListQueryContext } from './promo-list-query.resolver';

type PromoListQueryBuilder = {
  where: (...args: unknown[]) => PromoListQueryBuilder;
  orderBy: (...args: unknown[]) => PromoListQueryBuilder;
};

/**
 * Applies lifecycle and search only.
 * Sort is intentionally excluded so COUNT queries are not coupled to ORDER BY.
 */
export function applyPromoListFilters<T extends PromoListQueryBuilder>(
  query: T,
  context: PromoListQueryContext,
): T {
  let next = applyCatalogLifecycleFilter(query, context.lifecycleStatus) as T;
  return applyPromoSearch(next, context.search);
}

/** Applies sort to an already-filtered listing query (data query only). */
export function applyPromoListOrderBy<T extends PromoListQueryBuilder>(
  query: T,
  context: PromoListQueryContext,
): T {
  return applyPromoOrderBy(query, context.parsedQuery.orderBy);
}

function applyPromoSearch<T extends PromoListQueryBuilder>(
  query: T,
  search?: string,
): T {
  const term = normalizeSearchTerm(search);
  if (!term) {
    return query;
  }

  const pattern = toIlikePattern(term);
  return query.where((eb: any) =>
    eb.or(PROMO_SEARCH_COLUMNS.map((column) => eb(column, 'ilike', pattern))),
  ) as T;
}

function applyPromoOrderBy<T extends PromoListQueryBuilder>(
  query: T,
  orderBy: ParsedOrderBy | null,
): T {
  const resolved = orderBy ?? {
    field: PROMO_QUERY_CONFIG.defaultSort.dbColumn,
    direction: PROMO_QUERY_CONFIG.defaultSort.direction,
  };

  const definition = getPromoSortDefinitionByColumn(resolved.field);
  if (!definition) {
    throw new BadRequestException(`Unsupported sort field "${resolved.field}".`);
  }

  return query.orderBy(definition.dbColumn, resolved.direction) as T;
}
