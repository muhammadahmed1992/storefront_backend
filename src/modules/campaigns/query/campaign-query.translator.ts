import { BadRequestException } from '@nestjs/common';
import {
  FilterOperator,
  ParsedFieldFilter,
  ParsedOrderBy,
  ParsedWhereClause,
} from '@Common/query/parsed-query.types';
import { applyCatalogLifecycleFilter } from '@Common/utils/marketing-lifecycle';
import { normalizeSearchTerm, toIlikePattern } from '@Common/query/search.util';
import {
  CAMPAIGN_QUERY_CONFIG,
  CAMPAIGN_SEARCH_COLUMNS,
  CampaignFilterDefinition,
  getCampaignFilterDefinition,
  getCampaignSortDefinitionByColumn,
} from '../constants/campaign-query.config';
import { CampaignListQueryContext } from './campaign-list-query.resolver';

type CampaignListQueryBuilder = {
  where: (...args: unknown[]) => CampaignListQueryBuilder;
  orderBy: (...args: unknown[]) => CampaignListQueryBuilder;
};

export type CampaignListExecutionContext = CampaignListQueryContext;

const COLUMN_OPERATORS: Record<
  FilterOperator,
  (eb: any, column: string, value: unknown) => unknown
> = {
  eq: (eb, column, value) => eb(column, '=', value),
  ne: (eb, column, value) => eb(column, '!=', value),
  gt: (eb, column, value) => eb(column, '>', value),
  gte: (eb, column, value) => eb(column, '>=', value),
  lt: (eb, column, value) => eb(column, '<', value),
  lte: (eb, column, value) => eb(column, '<=', value),
  contains: (eb, column, value) => eb(column, 'ilike', `%${value}%`),
  startsWith: (eb, column, value) => eb(column, 'ilike', `${value}%`),
  endsWith: (eb, column, value) => eb(column, 'ilike', `%${value}`),
  in: (eb, column, value) => eb(column, 'in', normalizeArrayValue(value, 'in')),
  notIn: (eb, column, value) =>
    eb(column, 'not in', normalizeArrayValue(value, 'notIn')),
};

/**
 * Applies lifecycle, search, and filters only.
 * Sort is intentionally excluded so COUNT queries are not coupled to ORDER BY.
 */
export function applyCampaignListFilters<T extends CampaignListQueryBuilder>(
  query: T,
  context: CampaignListExecutionContext,
): T {
  let next = query;

  if (context.listMode === 'admin') {
    next = applyCatalogLifecycleFilter(next, context.lifecycleStatus ?? 'active', {
      tableOrAlias: CAMPAIGN_QUERY_CONFIG.lifecycle.tableOrAlias,
    }) as T;
  } else {
    next = applyCampaignStorefrontLifecycle(next);
  }

  next = applyCampaignSearch(next, context.search);
  next = applyCampaignAndFilters(next, context.parsedQuery.where);
  next = applyCampaignOrFilters(next, context.parsedQuery.where);

  return next;
}

/** Applies sort to an already-filtered listing query (data query only). */
export function applyCampaignListOrderBy<T extends CampaignListQueryBuilder>(
  query: T,
  context: CampaignListExecutionContext,
): T {
  const defaultSort =
    context.listMode === 'admin'
      ? CAMPAIGN_QUERY_CONFIG.adminDefaultSort
      : CAMPAIGN_QUERY_CONFIG.storefrontDefaultSort;

  return applyCampaignOrderBy(query, context.parsedQuery.orderBy, defaultSort);
}

function applyCampaignStorefrontLifecycle<T extends CampaignListQueryBuilder>(
  query: T,
): T {
  const now = new Date();

  return query
    .where('mc.deleted_at', 'is', null)
    .where('mc.is_active', '=', true)
    .where('mc.type', '=', 'campaign')
    .where((eb: any) =>
      eb.or([eb('mc.valid_from', 'is', null), eb('mc.valid_from', '<=', now)]),
    )
    .where((eb: any) =>
      eb.or([eb('mc.valid_until', 'is', null), eb('mc.valid_until', '>=', now)]),
    ) as T;
}

function applyCampaignSearch<T extends CampaignListQueryBuilder>(
  query: T,
  search?: string,
): T {
  const term = normalizeSearchTerm(search);
  if (!term) {
    return query;
  }

  const pattern = toIlikePattern(term);
  return query.where((eb: any) =>
    eb.or(CAMPAIGN_SEARCH_COLUMNS.map((column) => eb(column, 'ilike', pattern))),
  ) as T;
}

function applyCampaignAndFilters<T extends CampaignListQueryBuilder>(
  query: T,
  where: ParsedWhereClause,
): T {
  let next = query;

  for (const filter of where.and) {
    next = applyCampaignFilter(next, filter);
  }

  return next;
}

function applyCampaignOrFilters<T extends CampaignListQueryBuilder>(
  query: T,
  where: ParsedWhereClause,
): T {
  if (!where.or.length) {
    return query;
  }

  return query.where((eb: any) =>
    eb.or(
      where.or.map((branch) =>
        eb.and(
          branch.map((filter) => buildCampaignFilterExpression(eb, filter)),
        ),
      ),
    ),
  ) as T;
}

function applyCampaignFilter<T extends CampaignListQueryBuilder>(
  query: T,
  filter: ParsedFieldFilter,
): T {
  const definition = getCampaignFilterDefinition(filter.field);
  if (!definition) {
    throw new BadRequestException(`Unsupported filter field "${filter.field}".`);
  }

  return applyColumnFilter(query, definition.column!, filter, definition);
}

function applyColumnFilter<T extends CampaignListQueryBuilder>(
  query: T,
  column: string,
  filter: ParsedFieldFilter,
  definition: CampaignFilterDefinition,
): T {
  if (definition.operator) {
    assertExpectedOperator(filter, definition.operator);
  }

  return query.where((eb: any) =>
    buildColumnFilterExpression(eb, column, filter),
  ) as T;
}

function buildCampaignFilterExpression(eb: any, filter: ParsedFieldFilter) {
  const definition = getCampaignFilterDefinition(filter.field);
  if (!definition) {
    throw new BadRequestException(`Unsupported filter field "${filter.field}".`);
  }

  if (definition.operator) {
    assertExpectedOperator(filter, definition.operator);
  }

  return buildColumnFilterExpression(eb, definition.column!, filter);
}

function buildColumnFilterExpression(
  eb: any,
  column: string,
  filter: ParsedFieldFilter,
) {
  const applyOperator = COLUMN_OPERATORS[filter.operator];
  if (!applyOperator) {
    throw new BadRequestException(
      `Unsupported filter operator "${filter.operator as FilterOperator}".`,
    );
  }
  return applyOperator(eb, column, filter.value);
}

function assertExpectedOperator(
  filter: ParsedFieldFilter,
  expected: FilterOperator,
): void {
  if (filter.operator !== expected) {
    throw new BadRequestException(
      `${filter.field} filter only supports operator "${expected}".`,
    );
  }
}

function normalizeArrayValue(value: unknown, operator: FilterOperator): unknown[] {
  const items = Array.isArray(value) ? value : [value];
  if (!items.length) {
    throw new BadRequestException(`Operator "${operator}" expects at least one value.`);
  }
  return items;
}

function applyCampaignOrderBy<T extends CampaignListQueryBuilder>(
  query: T,
  orderBy: ParsedOrderBy | null,
  defaultSort: { dbColumn: string; direction: ParsedOrderBy['direction'] },
): T {
  const resolved = orderBy ?? {
    field: defaultSort.dbColumn,
    direction: defaultSort.direction,
  };

  const definition = getCampaignSortDefinitionByColumn(resolved.field);
  if (!definition) {
    throw new BadRequestException(`Unsupported sort field "${resolved.field}".`);
  }

  return query.orderBy(`mc.${definition.dbColumn}`, resolved.direction) as T;
}
