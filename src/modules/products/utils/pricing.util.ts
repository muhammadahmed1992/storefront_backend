/**
 * Computes customer-facing final price from selling price and variant-level discount %.
 * Single source of truth: product_variants.discount_percent
 * Does not persist — storefront/checkout re-validates server-side.
 */
export function computeFinalPrice(
  sellingPrice: number,
  discountPercent: number | null | undefined,
): number {
  const price = Number(sellingPrice);
  if (discountPercent == null || discountPercent <= 0) {
    return roundMoney(price);
  }
  const pct = Math.min(100, Number(discountPercent));
  return roundMoney(price * (1 - pct / 100));
}

export function roundMoney(value: number): number {
  return Math.round(value * 100) / 100;
}
