import { expressionBuilder, sql } from 'kysely';
import { DB } from '@DataAccess/database.types';
import { ParsedQuery } from '@Common/query/parsed-query.types';
import { variantFinalPriceSql } from '../utils/pricing.util';

export const PRODUCT_MIN_PRICE_ALIAS = 'pp';

export interface ProductPricingContext {
  tenantId: number;
  discountsEnabled: boolean;
}

/** Pre-aggregated min effective selling price per product (GROUP BY product_id only). */
export function buildProductMinPriceSubquery(ctx: ProductPricingContext) {
  const priceColumn = ctx.discountsEnabled
    ? variantFinalPriceSql('pv_fp')
    : sql<number>`CAST(${sql.ref('pv_fp.selling_price')} AS numeric)`;

  return expressionBuilder<DB>()
    .selectFrom('product_variants as pv_fp')
    .select([
      'pv_fp.product_id',
      sql<number>`MIN(${priceColumn})`.as('min_effective_price'),
    ])
    .where('pv_fp.tenant_id', '=', ctx.tenantId)
    .where('pv_fp.is_active', '=', true)
    .groupBy('pv_fp.product_id')
    .as(PRODUCT_MIN_PRICE_ALIAS);
}

export function needsProductPricingJoin(parsedQuery: ParsedQuery): boolean {
  const filters = [
    ...parsedQuery.where.and,
    ...parsedQuery.where.or.flat(),
  ];

  if (filters.some((filter) => filter.field === 'minPrice' || filter.field === 'maxPrice')) {
    return true;
  }

  return parsedQuery.orderBy?.field === 'selling_price';
}

export const PRODUCT_MIN_PRICE_COLUMN = `${PRODUCT_MIN_PRICE_ALIAS}.min_effective_price` as const;