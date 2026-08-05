import { StorefrontPageType } from '../routes/storefront-page-type.enum';
import { ResolvedStorefrontRoute } from '../routes/storefront-route.types';

const TENANT_PREFIX = 'tenant';

function normalizeSlug(slug: string): string {
  return String(slug || '')
    .trim()
    .toLowerCase();
}

/** Tenant-scoped HTML cache key builders. */
export function buildTenantScopedPrefix(tenantId: number): string {
  return `${TENANT_PREFIX}:${tenantId}`;
}

export function buildHomeCacheKey(tenantId: number): string {
  return `${buildTenantScopedPrefix(tenantId)}:home`;
}

export function buildProductsListingCacheKey(tenantId: number): string {
  return `${buildTenantScopedPrefix(tenantId)}:products`;
}

export function buildCategoryCacheKey(tenantId: number, slug: string): string {
  return `${buildTenantScopedPrefix(tenantId)}:category:${normalizeSlug(slug)}`;
}

export function buildBrandCacheKey(tenantId: number, slug: string): string {
  return `${buildTenantScopedPrefix(tenantId)}:brand:${normalizeSlug(slug)}`;
}

export function buildCampaignCacheKey(tenantId: number, slug: string): string {
  return `${buildTenantScopedPrefix(tenantId)}:campaign:${normalizeSlug(slug)}`;
}

export function buildProductCacheKey(
  tenantId: number,
  brandSlug: string,
  productSlug: string,
  variantSku: string,
): string {
  const brand = normalizeSlug(brandSlug);
  const slug = normalizeSlug(productSlug);
  const sku = normalizeSlug(variantSku);
  return `${buildTenantScopedPrefix(tenantId)}:product:${brand}:${slug}:sku:${sku}`;
}

export function buildHtmlCacheKey(
  tenantId: number,
  route: ResolvedStorefrontRoute,
): string | null {
  if (!route.cacheable || !route.pageType) {
    return null;
  }

  switch (route.pageType) {
    case StorefrontPageType.HOME:
      return buildHomeCacheKey(tenantId);
    case StorefrontPageType.PRODUCTS:
      return buildProductsListingCacheKey(tenantId);
    case StorefrontPageType.CATEGORY:
      return route.params.slug
        ? buildCategoryCacheKey(tenantId, route.params.slug)
        : null;
    case StorefrontPageType.BRAND:
      return route.params.slug
        ? buildBrandCacheKey(tenantId, route.params.slug)
        : null;
    case StorefrontPageType.CAMPAIGN:
      return route.params.slug
        ? buildCampaignCacheKey(tenantId, route.params.slug)
        : null;
    case StorefrontPageType.PRODUCT:
      if (
        route.params.brandSlug
        && route.params.productSlug
        && route.params.variantSku
      ) {
        return buildProductCacheKey(
          tenantId,
          route.params.brandSlug,
          route.params.productSlug,
          route.params.variantSku,
        );
      }
      return null;
    default:
      return null;
  }
}
