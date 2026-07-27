import { HtmlCacheInvalidationService } from '@Modules/storefront-html/services/html-cache-invalidation.service';

/**
 * Clears every SSR HTML cache entry for a tenant (home, category, brand, campaign, product).
 * Use when bootstrap-global data changes: navigation, currency, features, store settings.
 */
export function invalidateTenantStorefrontHtmlCache(
  invalidation: HtmlCacheInvalidationService | undefined,
  tenantId: number | undefined,
): void {
  if (invalidation && tenantId) {
    invalidation.invalidateTenant(tenantId);
  }
}
