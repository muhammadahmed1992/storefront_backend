/** Shared product mapping helpers for storefront SSR page mappers. */

export function pickDefaultVariant(variants: Array<Record<string, unknown>> = []) {
  const active = variants.filter((v) => v.isActive !== false && v.is_active !== false);
  if (active.length === 1) return active[0];
  const inStock = active.filter(
    (v) => Number(v.stockQuantity ?? v.stock_quantity ?? 0) > 0,
  );
  if (inStock.length) return inStock[0];
  return active[0] || null;
}
