import { HtmlCacheInvalidationService } from '@Modules/storefront-html/services/html-cache-invalidation.service';

export function invalidateProductsListingHtmlCache(
  invalidation: HtmlCacheInvalidationService | undefined,
  tenantId: number | undefined,
): void {
  if (invalidation && tenantId) {
    invalidation.invalidateProductsListing(tenantId);
  }
}
