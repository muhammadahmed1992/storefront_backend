/**
 * Computes customer-facing final price from selling price and optional product-level discount %.
 * Does not persist — storefront/checkout re-validates server-side.
 */
export function computeFinalPrice(
  sellingPrice: number,
  discountEnabled: boolean,
  discountPercent: number | null | undefined,
): number {
  const price = Number(sellingPrice);
  if (!discountEnabled || discountPercent == null || discountPercent <= 0) {
    return roundMoney(price);
  }
  const pct = Math.min(100, Number(discountPercent));
  return roundMoney(price * (1 - pct / 100));
}

export function roundMoney(value: number): number {
  return Math.round(value * 100) / 100;
}
