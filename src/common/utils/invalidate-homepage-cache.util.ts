import { HtmlCacheInvalidationService } from '@Modules/storefront-html/services/html-cache-invalidation.service';

export function invalidateHomepageHtmlCache(
  invalidation: HtmlCacheInvalidationService | undefined,
  tenantId: number | undefined,
): void {
  if (invalidation && tenantId) {
    invalidation.invalidateHome(tenantId);
    invalidation.invalidateProductsListing(tenantId);
  }
}
