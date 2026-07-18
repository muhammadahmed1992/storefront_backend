import { BadRequestException } from '@nestjs/common';
import { sql } from 'kysely';
import {
  FilterOperator,
  ParsedFieldFilter,
  ParsedOrderBy,
  ParsedQuery,
  ParsedWhereClause,
} from '@Common/query/parsed-query.types';
import { variantFinalPriceSql } from '../utils/pricing.util';
import {
  isProductFilterableField,
  PRODUCT_QUERY_CONFIG,
  PRODUCT_SEARCH_COLUMNS,
} from '../constants/product-query.config';
import { normalizeSearchTerm, toIlikePattern } from '@Common/query/search.util';

type ProductListQueryBuilder = {
  where: (...args: unknown[]) => ProductListQueryBuilder;
  orderBy: (...args: unknown[]) => ProductListQueryBuilder;
};

export interface ProductQueryTranslatorContext {
  tenantId: number;
  discountsEnabled: boolean;
}

export function applyProductSearch<T extends ProductListQueryBuilder>(
  query: T,
  search?: string,
): T {
  const term = normalizeSearchTerm(search);
  if (!term) {
    return query;
  }

  const pattern = toIlikePattern(term);
  return query.where((eb: any) =>
    eb.or(
      PRODUCT_SEARCH_COLUMNS.map((column) => eb(column, 'ilike', pattern)),
    ),
  ) as T;
}

export function applyProductParsedQuery<T extends ProductListQueryBuilder>(
  query: T,
  parsedQuery: ParsedQuery,
  ctx: ProductQueryTranslatorContext,
): T {
  let next = applyProductWhere(query, parsedQuery.where, ctx);
  if (parsedQuery.orderBy) {
    next = applyProductOrderBy(next, parsedQuery.orderBy, ctx);
  }
  return next;
}

function applyProductWhere<T extends ProductListQueryBuilder>(
  query: T,
  where: ParsedWhereClause,
  ctx: ProductQueryTranslatorContext,
): T {
  let next = query;

  for (const filter of where.and) {
    next = applyProductFilter(next, filter, ctx);
  }

  if (where.or.length) {
    next = next.where((eb: any) =>
      eb.or(
        where.or.map((branch) =>
          eb.and(branch.map((filter) => buildProductFilterExpression(eb, filter, ctx))),
        ),
      ),
    ) as T;
  }

  return next;
}

function applyProductFilter<T extends ProductListQueryBuilder>(
  query: T,
  filter: ParsedFieldFilter,
  ctx: ProductQueryTranslatorContext,
): T {
  if (!isProductFilterableField(filter.field)) {
    throw new BadRequestException(`Unsupported filter field "${filter.field}".`);
  }

  const config = PRODUCT_QUERY_CONFIG.filterable[filter.field];

  if (config.kind === 'purchasable') {
    if (filter.operator !== 'eq' || filter.value !== true) {
      throw new BadRequestException('purchasable filter only supports eq=true.');
    }
    return applyPurchasableFilter(query, ctx.tenantId);
  }

  if (config.kind === 'effectivePriceMin') {
    return applyEffectivePriceBound(query, filter, 'min', ctx);
  }

  if (config.kind === 'effectivePriceMax') {
    return applyEffectivePriceBound(query, filter, 'max', ctx);
  }

  if (config.kind === 'column') {
    return applyColumnFilter(query, config.column, filter);
  }

  throw new BadRequestException(`Unsupported filter field "${filter.field}".`);
}

function applyPurchasableFilter<T extends ProductListQueryBuilder>(
  query: T,
  tenantId: number,
): T {
  return query
    .where('p.is_active', '=', true)
    .where((eb: any) =>
      eb.exists(
        eb
          .selectFrom('product_variants as pv_p')
          .select('pv_p.id')
          .whereRef('pv_p.product_id', '=', 'p.id')
          .where('pv_p.tenant_id', '=', tenantId)
          .where('pv_p.is_active', '=', true)
          .where('pv_p.stock_quantity', '>', 0),
      ),
    ) as T;
}

function applyEffectivePriceBound<T extends ProductListQueryBuilder>(
  query: T,
  filter: ParsedFieldFilter,
  bound: 'min' | 'max',
  ctx: ProductQueryTranslatorContext,
): T {
  const operator = bound === 'min' ? 'gte' : 'lte';
  if (filter.operator !== operator) {
    throw new BadRequestException(
      `${filter.field} filter only supports operator "${operator}".`,
    );
  }

  const value = Number(filter.value);
  if (!Number.isFinite(value)) {
    throw new BadRequestException(`${filter.field} must be a number.`);
  }

  const priceExpr = minEffectivePriceExpr(ctx);
  const sqlOperator = bound === 'min' ? '>=' : '<=';
  return query.where(priceExpr, sqlOperator, value) as T;
}

function applyColumnFilter<T extends ProductListQueryBuilder>(
  query: T,
  column: string,
  filter: ParsedFieldFilter,
): T {
  return query.where((eb: any) => buildColumnFilterExpression(eb, column, filter)) as T;
}

function buildProductFilterExpression(
  eb: any,
  filter: ParsedFieldFilter,
  ctx: ProductQueryTranslatorContext,
) {
  if (!isProductFilterableField(filter.field)) {
    throw new BadRequestException(`Unsupported filter field "${filter.field}".`);
  }

  const config = PRODUCT_QUERY_CONFIG.filterable[filter.field];

  if (config.kind === 'purchasable') {
    if (filter.operator !== 'eq' || filter.value !== true) {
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

  if (config.kind === 'effectivePriceMin' || config.kind === 'effectivePriceMax') {
    const operator = config.kind === 'effectivePriceMin' ? 'gte' : 'lte';
    if (filter.operator !== operator) {
      throw new BadRequestException(
        `${filter.field} filter only supports operator "${operator}".`,
      );
    }
    const value = Number(filter.value);
    if (!Number.isFinite(value)) {
      throw new BadRequestException(`${filter.field} must be a number.`);
    }
    const sqlOperator = config.kind === 'effectivePriceMin' ? '>=' : '<=';
    return eb(minEffectivePriceExpr(ctx), sqlOperator, value);
  }

  if (config.kind === 'column') {
    return buildColumnFilterExpression(eb, config.column, filter);
  }

  throw new BadRequestException(`Unsupported filter field "${filter.field}".`);
}

function buildColumnFilterExpression(
  eb: any,
  column: string,
  filter: ParsedFieldFilter,
) {
  switch (filter.operator) {
    case 'eq':
      return eb(column, '=', filter.value);
    case 'ne':
      return eb(column, '!=', filter.value);
    case 'gt':
      return eb(column, '>', filter.value);
    case 'gte':
      return eb(column, '>=', filter.value);
    case 'lt':
      return eb(column, '<', filter.value);
    case 'lte':
      return eb(column, '<=', filter.value);
    case 'contains':
      return eb(column, 'ilike', `%${filter.value}%`);
    case 'startsWith':
      return eb(column, 'ilike', `${filter.value}%`);
    case 'endsWith':
      return eb(column, 'ilike', `%${filter.value}`);
    case 'in':
      return eb(column, 'in', normalizeArrayValue(filter.value, filter.operator));
    case 'notIn':
      return eb(column, 'not in', normalizeArrayValue(filter.value, filter.operator));
    default:
      throw new BadRequestException(`Unsupported filter operator "${filter.operator as FilterOperator}".`);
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
  orderBy: ParsedOrderBy,
  ctx: ProductQueryTranslatorContext,
): T {
  if (orderBy.field === 'selling_price') {
    const priceColumn = ctx.discountsEnabled
      ? variantFinalPriceSql('pv')
      : sql<number>`CAST(${sql.ref('pv.selling_price')} AS numeric)`;

    return query.orderBy(
      sql`(SELECT MIN(${priceColumn}) FROM product_variants pv WHERE pv.product_id = p.id AND pv.tenant_id = ${sql.lit(ctx.tenantId)})`,
      orderBy.direction,
    ) as T;
  }

  return query.orderBy(`p.${orderBy.field}`, orderBy.direction) as T;
}

function minEffectivePriceExpr(ctx: ProductQueryTranslatorContext) {
  const priceColumn = ctx.discountsEnabled
    ? variantFinalPriceSql('pv_fp')
    : sql<number>`CAST(${sql.ref('pv_fp.selling_price')} AS numeric)`;

  return sql<number>`(
    SELECT MIN(${priceColumn})
    FROM product_variants pv_fp
    WHERE pv_fp.product_id = p.id
      AND pv_fp.tenant_id = ${sql.lit(ctx.tenantId)}
      AND pv_fp.is_active = true
  )`;
}
