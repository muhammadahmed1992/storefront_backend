import { StorefrontPageType } from './storefront-page-type.enum';
import { RESERVED_SEGMENTS } from './reserved-segments';
import { ResolvedStorefrontRoute } from './storefront-route.types';
import {
  decodeRouteSegment,
  isCanonicalProductPath,
  isLegacyProductPath,
  normalizeStorefrontPathname,
  parseProductPath,
} from '../../../shared/routes/product-routes.contract';

function cacheableRoute(
  pathname: string,
  pageType: StorefrontPageType,
  params: ResolvedStorefrontRoute['params'] = {},
): ResolvedStorefrontRoute {
  return {
    pathname,
    pageType,
    params,
    cacheable: true,
    isDynamicSpaRoute: false,
  };
}

function dynamicSpaRoute(pathname: string): ResolvedStorefrontRoute {
  return {
    pathname,
    pageType: null,
    params: {},
    cacheable: false,
    isDynamicSpaRoute: true,
  };
}

function nonCacheableRoute(pathname: string): ResolvedStorefrontRoute {
  return {
    pathname,
    pageType: null,
    params: {},
    cacheable: false,
    isDynamicSpaRoute: false,
  };
}

/**
 * Resolve a storefront pathname into a cacheable browsing route.
 * Product path semantics come from the shared route contract.
 */
export function resolveStorefrontRoute(
  pathname: string,
  query: Record<string, string | undefined> = {},
): ResolvedStorefrontRoute {
  const path = normalizeStorefrontPathname(pathname);
  const legacySku = query.sku?.trim() || undefined;

  if (
    path === '/cart'
    || path === '/checkout'
    || path === '/confirmation'
    || path === '/login'
    || path === '/signup'
    || path === '/verify-email'
    || path === '/saved'
    || path === '/admin'
    || path.startsWith('/admin/')
  ) {
    return dynamicSpaRoute(path);
  }

  if (path === '/') {
    return cacheableRoute(path, StorefrontPageType.HOME);
  }

  if (path === '/products') {
    return cacheableRoute(path, StorefrontPageType.PRODUCTS);
  }

  if (path === '/categories' || path === '/brands' || path === '/campaigns') {
    return nonCacheableRoute(path);
  }

  const campaignMatch = path.match(/^\/campaigns\/([^/]+)$/);
  if (campaignMatch) {
    const slug = decodeRouteSegment(campaignMatch[1]);
    return cacheableRoute(path, StorefrontPageType.CAMPAIGN, { slug });
  }

  const parsedProduct = parseProductPath(path);
  if (parsedProduct) {
    const { params } = parsedProduct;

    if (params.brand && params.slug && params.sku) {
      return cacheableRoute(path, StorefrontPageType.PRODUCT, {
        brandSlug: params.brand,
        productSlug: params.slug,
        variantSku: params.sku,
        slug: params.slug,
      });
    }

    if (params.id) {
      return cacheableRoute(path, StorefrontPageType.PRODUCT, {
        legacyId: params.id,
        sku: legacySku,
      });
    }

    return cacheableRoute(path, StorefrontPageType.PRODUCT, {
      slug: params.slug,
      categorySlug: params.category,
      productSlug: params.slug,
      sku: legacySku,
    });
  }

  const brandMatch = path.match(/^\/brands\/([^/]+)$/);
  if (brandMatch) {
    const slug = decodeRouteSegment(brandMatch[1]);
    return cacheableRoute(path, StorefrontPageType.BRAND, { slug });
  }

  const categoryMatch = path.match(/^\/categories\/([^/]+)$/);
  if (categoryMatch) {
    const slug = decodeRouteSegment(categoryMatch[1]);
    if (RESERVED_SEGMENTS.has(slug)) {
      return nonCacheableRoute(path);
    }
    return cacheableRoute(path, StorefrontPageType.CATEGORY, { slug });
  }

  return nonCacheableRoute(path);
}

export function isStorefrontHtmlRoute(pathname: string): boolean {
  const route = resolveStorefrontRoute(pathname);
  return route.cacheable;
}

export function isLegacyProductRoute(pathname: string): boolean {
  const path = normalizeStorefrontPathname(pathname);
  return isLegacyProductPath(path);
}

export function isCanonicalProductRoute(pathname: string): boolean {
  const path = normalizeStorefrontPathname(pathname);
  return isCanonicalProductPath(path);
}
