import { StorefrontPageType } from './storefront-page-type.enum';
import { RESERVED_SEGMENTS } from './reserved-segments';
import { ResolvedStorefrontRoute } from './storefront-route.types';

function normalizePathname(pathname: string): string {
  const path = pathname.split('?')[0] || '/';
  if (!path.startsWith('/')) {
    return `/${path}`;
  }
  return path.length > 1 && path.endsWith('/')
    ? path.slice(0, -1)
    : path;
}

function decodeSegment(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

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
 * Mirrors storefront_frontend/utils/routing/routes.js parsePath semantics
 * for server-generated HTML pages only.
 */
export function resolveStorefrontRoute(pathname: string): ResolvedStorefrontRoute {
  const path = normalizePathname(pathname);

  if (
    path === '/cart'
    || path === '/checkout'
    || path === '/confirmation'
    || path === '/login'
    || path === '/signup'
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
    const slug = decodeSegment(campaignMatch[1]);
    return cacheableRoute(path, StorefrontPageType.CAMPAIGN, { slug });
  }

  const brandMatch = path.match(/^\/brands\/([^/]+)$/);
  if (brandMatch) {
    const slug = decodeSegment(brandMatch[1]);
    return cacheableRoute(path, StorefrontPageType.BRAND, { slug });
  }

  const categoryMatch = path.match(/^\/categories\/([^/]+)$/);
  if (categoryMatch) {
    const slug = decodeSegment(categoryMatch[1]);
    if (RESERVED_SEGMENTS.has(slug)) {
      return nonCacheableRoute(path);
    }
    return cacheableRoute(path, StorefrontPageType.CATEGORY, { slug });
  }

  const legacyProductMatch = path.match(/^\/product\/(.+)$/);
  if (legacyProductMatch) {
    const segment = decodeSegment(legacyProductMatch[1]);
    if (/^\d+$/.test(segment)) {
      return cacheableRoute(path, StorefrontPageType.PRODUCT, { legacyId: segment });
    }
    return cacheableRoute(path, StorefrontPageType.PRODUCT, { slug: segment });
  }

  const canonicalProductMatch = path.match(/^\/([^/]+)\/([^/]+)$/);
  if (canonicalProductMatch) {
    const categorySlug = decodeSegment(canonicalProductMatch[1]);
    const productSlug = decodeSegment(canonicalProductMatch[2]);
    if (!RESERVED_SEGMENTS.has(categorySlug)) {
      return cacheableRoute(path, StorefrontPageType.PRODUCT, {
        slug: productSlug,
        categorySlug,
        productSlug,
      });
    }
  }

  return nonCacheableRoute(path);
}

export function isStorefrontHtmlRoute(pathname: string): boolean {
  const route = resolveStorefrontRoute(pathname);
  return route.cacheable;
}
