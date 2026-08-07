import { HtmlCacheInvalidationService } from '@Modules/storefront-html/services/html-cache-invalidation.service';

export function invalidateProductHtmlCache(
  invalidation: HtmlCacheInvalidationService | undefined,
  tenantId: number | undefined,
  slug: string | null | undefined,
  brandSlug?: string | null,
): void {
  const normalized = String(slug ?? '').trim().toLowerCase();
  const brand = String(brandSlug ?? '').trim().toLowerCase();
  if (invalidation && tenantId && normalized) {
    invalidation.invalidateProduct(tenantId, normalized, brand || undefined);
  }
}
