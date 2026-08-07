import { slugifySegment } from '../utils/storefront-path.util';
import { buildCanonicalProductPath } from '../../../shared/routes/product-routes.contract';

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

export function resolveBrandSlug(product: Record<string, unknown>): string {
  const explicit = product.brandSlug ?? product.brand_slug;
  if (explicit) return String(explicit);
  return slugifySegment(String(product.brandName ?? product.brand_name ?? ''));
}

export function resolveVariantSku(
  product: Record<string, unknown>,
  variant?: Record<string, unknown> | null,
): string {
  const selected = variant ?? pickDefaultVariant(
    (product.variants as Array<Record<string, unknown>>) || [],
  );
  return String(selected?.sku ?? '').trim();
}

export function buildProductHrefFromCatalog(product: Record<string, unknown>): string {
  const brandSlug = resolveBrandSlug(product);
  const productSlug = String(product.slug ?? product.id ?? '');
  const sku = resolveVariantSku(product);
  if (brandSlug && productSlug && sku) {
    return buildCanonicalProductPath(brandSlug, productSlug, sku);
  }
  return '/products';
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
