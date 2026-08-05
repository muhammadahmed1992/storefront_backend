import { slugifySegment } from '../utils/storefront-path.util';

/** Shared product mapping helpers for storefront SSR page mappers. */

/** Prefer DB category slug; fall back to slugified name when no canonical slug exists. */
export function resolveCategorySlug(
  product: Record<string, unknown>,
  fallback?: string,
): string {
  if (fallback) return fallback;
  const explicit = product.categorySlug ?? product.category_slug;
  if (explicit) return String(explicit);
  return slugifySegment(String(product.categoryName ?? product.category_name ?? ''));
}

export function pickDefaultVariant(variants: Array<Record<string, unknown>> = []) {
  const active = variants.filter((v) => v.isActive !== false && v.is_active !== false);
  if (active.length === 1) return active[0];
  const inStock = active.filter(
    (v) => Number(v.stockQuantity ?? v.stock_quantity ?? 0) > 0,
  );
  if (inStock.length) return inStock[0];
  return active[0] || null;
}
