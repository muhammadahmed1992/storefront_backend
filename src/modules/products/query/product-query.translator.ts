import { BadRequestException } from '@nestjs/common';
import { sql } from 'kysely';
import {
  FilterOperator,
  ParsedFieldFilter,
  ParsedOrderBy,
  ParsedWhereClause,
} from '@Common/query/parsed-query.types';
import {
  applyCatalogLifecycleFilter,
} from '@Common/utils/catalog-lifecycle';
import {
  getProductFilterDefinition,
  getProductSortDefinitionByColumn,
  PRODUCT_QUERY_CONFIG,
  PRODUCT_SEARCH_COLUMNS,
  ProductFilterDefinition,
  ProductFilterKind,
} from '../constants/product-query.config';
import { normalizeSearchTerm, toIlikePattern } from '@Common/query/search.util';
import { ProductListQueryContext } from './product-list-query.resolver';
import {
  buildProductMinPriceSubquery,
  needsProductPricingJoin,
  PRODUCT_MIN_PRICE_ALIAS,
  PRODUCT_MIN_PRICE_COLUMN,
} from './product-min-price.subquery';
import {
  buildProductSalesCountSubquery,
  needsProductSalesJoin,
  PRODUCT_SALES_COUNT_ALIAS,
  PRODUCT_SALES_COUNT_COLUMN,
} from './product-sales-count.subquery';

type ProductListQueryBuilder = {
  where: (...args: unknown[]) => ProductListQueryBuilder;
  orderBy: (...args: unknown[]) => ProductListQueryBuilder;
  leftJoin: (...args: unknown[]) => ProductListQueryBuilder;
};

export interface ProductQueryTranslatorContext {
  tenantId: number;
  discountsEnabled: boolean;
}

export interface ProductListExecutionContext extends ProductListQueryContext {
  runtime: ProductQueryTranslatorContext;
}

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

const PRICE_FILTER_FIELDS = new Set(['minPrice', 'maxPrice']);

/**
 * Applies lifecycle, search, and filters only.
 * Sort is intentionally excluded so COUNT queries are not coupled to ORDER BY.
 */
export function applyProductListFilters<T extends ProductListQueryBuilder>(
  query: T,
  context: ProductListExecutionContext,
): T {
  let next = applyCatalogLifecycleFilter(
    query,
    context.lifecycleStatus,
    {
      tableOrAlias: PRODUCT_QUERY_CONFIG.lifecycle.tableOrAlias,
    },
  ) as T;

  next = applyProductSearch(next, context.search);
  next = applyProductAndFilters(next, context.parsedQuery.where, context.runtime, {
    includePrice: false,
  });

  if (needsProductPricingJoin(context.parsedQuery)) {
    next = joinProductMinPrice(next, context.runtime);
  }

  if (needsProductSalesJoin(context.parsedQuery)) {
    next = joinProductSalesCount(next, context.runtime);
  }

  next = applyProductAndFilters(next, context.parsedQuery.where, context.runtime, {
    includePrice: true,
    priceOnly: true,
  });
  next = applyProductOrFilters(next, context.parsedQuery.where, context.runtime);

  return next;
}

/** Applies sort to an already-filtered listing query (data query only). */
export function applyProductListOrderBy<T extends ProductListQueryBuilder>(
  query: T,
  context: ProductListExecutionContext,
): T {
  return applyProductOrderBy(query, context.parsedQuery.orderBy, context.runtime);
}

/** @deprecated Use applyProductListFilters + applyProductListOrderBy separately. */
export function applyProductListQuery<T extends ProductListQueryBuilder>(
  query: T,
  context: ProductListExecutionContext,
): T {
  const filtered = applyProductListFilters(query, context);
  return applyProductListOrderBy(filtered, context);
}

function joinProductMinPrice<T extends ProductListQueryBuilder>(
  query: T,
  ctx: ProductQueryTranslatorContext,
): T {
  const pricing = buildProductMinPriceSubquery(ctx);
  return query.leftJoin(
    pricing,
    `${PRODUCT_MIN_PRICE_ALIAS}.product_id`,
    'p.id',
  ) as T;
}

function joinProductSalesCount<T extends ProductListQueryBuilder>(
  query: T,
  ctx: ProductQueryTranslatorContext,
): T {
  const sales = buildProductSalesCountSubquery(ctx);
  return query.leftJoin(
    sales,
    `${PRODUCT_SALES_COUNT_ALIAS}.product_id`,
    'p.id',
  ) as T;
}

function applyProductSearch<T extends ProductListQueryBuilder>(
  query: T,
  search?: string,
): T {
  const term = normalizeSearchTerm(search);
  if (!term) {
    return query;
  }

  const pattern = toIlikePattern(term);
  return query.where((eb: any) =>
    eb.or(PRODUCT_SEARCH_COLUMNS.map((column) => eb(column, 'ilike', pattern))),
  ) as T;
}

function applyProductAndFilters<T extends ProductListQueryBuilder>(
  query: T,
  where: ParsedWhereClause,
  ctx: ProductQueryTranslatorContext,
  options: { includePrice: boolean; priceOnly?: boolean },
): T {
  let next = query;

  for (const filter of where.and) {
    const isPrice = PRICE_FILTER_FIELDS.has(filter.field);
    if (options.priceOnly && !isPrice) continue;
    if (!options.includePrice && isPrice) continue;
    next = applyProductFilter(next, filter, ctx);
  }

  return next;
}

function applyProductOrFilters<T extends ProductListQueryBuilder>(
  query: T,
  where: ParsedWhereClause,
  ctx: ProductQueryTranslatorContext,
): T {
  if (!where.or.length) {
    return query;
  }

  return query.where((eb: any) =>
    eb.or(
      where.or.map((branch) =>
        eb.and(
          branch.map((filter) => buildProductFilterExpression(eb, filter, ctx)),
        ),
      ),
    ),
  ) as T;
}

function applyProductFilter<T extends ProductListQueryBuilder>(
  query: T,
  filter: ParsedFieldFilter,
  ctx: ProductQueryTranslatorContext,
): T {
  const definition = getProductFilterDefinition(filter.field);
  if (!definition) {
    throw new BadRequestException(`Unsupported filter field "${filter.field}".`);
  }

  const handler = FILTER_KIND_APPLIERS[definition.kind];
  return handler(query, filter, definition, ctx);
}

const FILTER_KIND_APPLIERS: Record<
  ProductFilterKind,
  <T extends ProductListQueryBuilder>(
    query: T,
    filter: ParsedFieldFilter,
    definition: ProductFilterDefinition,
    ctx: ProductQueryTranslatorContext,
  ) => T
> = {
  column: (query, filter, definition) =>
    applyColumnFilter(query, definition.column!, filter),
  effectivePriceMin: (query, filter, definition) =>
    applyEffectivePriceBound(query, filter, definition),
  effectivePriceMax: (query, filter, definition) =>
    applyEffectivePriceBound(query, filter, definition),
  purchasable: (query, filter, definition, ctx) =>
    applyPurchasableFilter(query, filter, definition, ctx),
  onSale: (query, filter, definition, ctx) =>
    applyOnSaleFilter(query, filter, definition, ctx),
};

function applyPurchasableFilter<T extends ProductListQueryBuilder>(
  query: T,
  filter: ParsedFieldFilter,
  definition: ProductFilterDefinition,
  ctx: ProductQueryTranslatorContext,
): T {
  assertExpectedOperator(filter, definition.operator ?? 'eq');
  if (filter.value !== true) {
    throw new BadRequestException('purchasable filter only supports eq=true.');
  }

  return query
    .where('p.is_active', '=', true)
    .where((eb: any) =>
      eb.exists(
        eb
          .selectFrom('product_variants as pv_p')
          .select('pv_p.id')
          .whereRef('pv_p.product_id', '=', 'p.id')
          .where('pv_p.tenant_id', '=', ctx.tenantId)
          .where('pv_p.is_active', '=', true)
          .where('pv_p.stock_quantity', '>', 0),
      ),
    ) as T;
}

function applyOnSaleFilter<T extends ProductListQueryBuilder>(
  query: T,
  filter: ParsedFieldFilter,
  definition: ProductFilterDefinition,
  ctx: ProductQueryTranslatorContext,
): T {
  assertExpectedOperator(filter, definition.operator ?? 'eq');
  if (filter.value !== true) {
    throw new BadRequestException('onSale filter only supports eq=true.');
  }

  if (!ctx.discountsEnabled) {
    return query.where('p.id', '=', -1) as T;
  }

  return query.where((eb: any) =>
    eb.exists(
      eb
        .selectFrom('product_variants as pv_sale')
        .select('pv_sale.id')
        .whereRef('pv_sale.product_id', '=', 'p.id')
        .where('pv_sale.tenant_id', '=', ctx.tenantId)
        .where('pv_sale.is_active', '=', true)
        .where(sql`CAST(${sql.ref('pv_sale.discount_percent')} AS numeric)`, '>', 0),
    ),
  ) as T;
}

function applyEffectivePriceBound<T extends ProductListQueryBuilder>(
  query: T,
  filter: ParsedFieldFilter,
  definition: ProductFilterDefinition,
): T {
  assertExpectedOperator(filter, definition.operator!);

  const value = Number(filter.value);
  if (!Number.isFinite(value)) {
    throw new BadRequestException(`${filter.field} must be a number.`);
  }

  const sqlOperator = definition.kind === 'effectivePriceMin' ? '>=' : '<=';
  return query.where(PRODUCT_MIN_PRICE_COLUMN, sqlOperator, value) as T;
}

function applyColumnFilter<T extends ProductListQueryBuilder>(
  query: T,
  column: string,
  filter: ParsedFieldFilter,
): T {
  return query.where((eb: any) =>
    buildColumnFilterExpression(eb, column, filter),
  ) as T;
}

function buildProductFilterExpression(
  eb: any,
  filter: ParsedFieldFilter,
  ctx: ProductQueryTranslatorContext,
) {
  const definition = getProductFilterDefinition(filter.field);
  if (!definition) {
    throw new BadRequestException(`Unsupported filter field "${filter.field}".`);
  }

  if (definition.kind === 'purchasable') {
    assertExpectedOperator(filter, definition.operator ?? 'eq');
    if (filter.value !== true) {
      throw new BadRequestException('purchasable filter only supports eq=true.');
    }
    return eb.and([
      eb('p.is_active', '=', true),
      eb.exists(
        eb
          .selectFrom('product_variants as pv_p')
          .select('pv_p.id')
          .whereRef('pv_p.product_id', '=', 'p.id')
          .where('pv_p.tenant_id', '=', ctx.tenantId)
          .where('pv_p.is_active', '=', true)
          .where('pv_p.stock_quantity', '>', 0),
      ),
    ]);
  }

  if (definition.kind === 'onSale') {
    assertExpectedOperator(filter, definition.operator ?? 'eq');
    if (filter.value !== true) {
      throw new BadRequestException('onSale filter only supports eq=true.');
    }
    if (!ctx.discountsEnabled) {
      return eb('p.id', '=', -1);
    }
    return eb.exists(
      eb
        .selectFrom('product_variants as pv_sale')
        .select('pv_sale.id')
        .whereRef('pv_sale.product_id', '=', 'p.id')
        .where('pv_sale.tenant_id', '=', ctx.tenantId)
        .where('pv_sale.is_active', '=', true)
        .where(sql`CAST(${sql.ref('pv_sale.discount_percent')} AS numeric)`, '>', 0),
    );
  }

  if (
    definition.kind === 'effectivePriceMin' ||
    definition.kind === 'effectivePriceMax'
  ) {
    assertExpectedOperator(filter, definition.operator!);
    const value = Number(filter.value);
    if (!Number.isFinite(value)) {
      throw new BadRequestException(`${filter.field} must be a number.`);
    }
    const sqlOperator = definition.kind === 'effectivePriceMin' ? '>=' : '<=';
    return eb(PRODUCT_MIN_PRICE_COLUMN, sqlOperator, value);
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

function applyProductOrderBy<T extends ProductListQueryBuilder>(
  query: T,
  orderBy: ParsedOrderBy | null,
  ctx: ProductQueryTranslatorContext,
): T {
  const resolved = orderBy ?? {
    field: PRODUCT_QUERY_CONFIG.defaultSort.dbColumn,
    direction: PRODUCT_QUERY_CONFIG.defaultSort.direction,
  };

  const definition = getProductSortDefinitionByColumn(resolved.field);
  if (!definition) {
    throw new BadRequestException(`Unsupported sort field "${resolved.field}".`);
  }

  if (definition.kind === 'effectivePrice') {
    return query.orderBy(PRODUCT_MIN_PRICE_COLUMN, resolved.direction) as T;
  }

  if (definition.kind === 'salesCount') {
    return query
      .orderBy(
        sql`COALESCE(${sql.ref(PRODUCT_SALES_COUNT_COLUMN)}, 0)`,
        resolved.direction,
      )
      .orderBy('p.created_at', 'desc') as T;
  }

  return query.orderBy(`p.${definition.dbColumn}`, resolved.direction) as T;
}
