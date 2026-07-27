import { sql, RawBuilder } from 'kysely';

/**
 * Computes customer-facing final price from selling price and variant-level discount %.
 * Single source of truth: product_variants.discount_percent
 * Does not persist — storefront/checkout re-validates server-side.
 */
export function effectiveDiscountPercent(
  discountPercent: number | null | undefined,
  discountsEnabled = true,
): number | null {
  if (!discountsEnabled || discountPercent == null || discountPercent <= 0) {
    return null;
  }
  return Math.min(100, Number(discountPercent));
}

export function computeFinalPrice(
  sellingPrice: number,
  discountPercent: number | null | undefined,
  options?: { discountsEnabled?: boolean },
): number {
  const price = Number(sellingPrice);
  const pct = effectiveDiscountPercent(
    discountPercent,
    options?.discountsEnabled ?? true,
  );
  if (pct == null) {
    return roundMoney(price);
  }
  return roundMoney(price * (1 - pct / 100));
}

export function roundMoney(value: number): number {
  return Math.round(value * 100) / 100;
}

/** SQL expression matching computeFinalPrice for a variant row alias (e.g. pv). */
export function variantFinalPriceSql(alias: string): RawBuilder<number> {
  return sql<number>`ROUND(
    CAST(${sql.ref(`${alias}.selling_price`)} AS numeric) * (
      1 - LEAST(
        100,
        COALESCE(NULLIF(CAST(${sql.ref(`${alias}.discount_percent`)} AS numeric), 0), 0)
      ) / 100.0
    ),
    2
  )`;
}
