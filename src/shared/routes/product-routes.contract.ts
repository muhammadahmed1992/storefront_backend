import contract from '../../../../storefront_shared/routes/storefront-routes.contract.json';

export function normalizeStorefrontPathname(pathname: string): string {
  let path = pathname || '/';
  if (!path.startsWith('/')) path = `/${path}`;
  if (path.length > 1 && path.endsWith('/')) {
    path = path.slice(0, -1);
  }
  if (path === '/index.html' || path.endsWith('/index.html')) {
    path = path.replace(/\/?index\.html$/i, '') || '/';
  }
  return path || '/';
}

export function decodeRouteSegment(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

export const ROUTE_CONTRACT = Object.freeze(contract);

export const RESERVED_SEGMENTS = new Set<string>(contract.reservedSegments);

/** @deprecated Legacy query param — canonical URLs embed SKU in the path. */
export const PRODUCT_QUERY_PARAMS = Object.freeze({
  SKU: contract.queryParams.sku,
});

function enc(value: string): string {
  return encodeURIComponent(String(value));
}

export function isReservedSegment(segment: string): boolean {
  return RESERVED_SEGMENTS.has(String(segment || '').toLowerCase());
}

export function buildCanonicalProductPath(
  brandSlug: string,
  productSlug: string,
  variantSku: string,
): string {
  const brand = String(brandSlug || '').trim();
  const slug = String(productSlug || '').trim();
  const sku = String(variantSku || '').trim();
  if (!brand || !slug || !sku) {
    return '/products';
  }
  return `/${enc(brand)}/${enc(slug)}/${enc(sku)}`;
}

/** Phase 5 canonical format — redirect-only. */
export function isPhase5ProductPath(pathname: string): boolean {
  const path = normalizeStorefrontPathname(pathname);
  return /^\/brands\/[^/]+\/products\/[^/]+\/[^/]+$/.test(path);
}

/** @deprecated Use buildCanonicalProductPath. */
export function buildProductDetailPath(
  categorySlug: string,
  productSlug: string,
  query: Record<string, string | undefined> = {},
): string {
  const sku = query.sku ?? query[PRODUCT_QUERY_PARAMS.SKU];
  if (sku && categorySlug && productSlug) {
    return buildLegacyCategoryProductPath(categorySlug, productSlug, sku);
  }
  if (productSlug && categorySlug && !isReservedSegment(categorySlug)) {
    return `/${enc(categorySlug)}/${enc(productSlug)}`;
  }
  if (productSlug) {
    return `/product/${enc(productSlug)}`;
  }
  return '/products';
}

export function buildLegacyCategoryProductPath(
  categorySlug: string,
  productSlug: string,
  sku: string,
): string {
  let base = `/${enc(categorySlug)}/${enc(productSlug)}`;
  if (sku) {
    base = `${base}?${PRODUCT_QUERY_PARAMS.SKU}=${enc(sku)}`;
  }
  return base;
}

export function buildLegacyProductPath(slugOrId: string | number): string {
  return `/product/${enc(String(slugOrId))}`;
}

export function isCanonicalProductPath(pathname: string): boolean {
  const path = normalizeStorefrontPathname(pathname);
  const match = path.match(/^\/([^/]+)\/([^/]+)\/([^/]+)$/);
  if (!match) return false;
  return !isReservedSegment(decodeRouteSegment(match[1]));
}

export interface ParsedProductRoute {
  view: 'product';
  params: Record<string, string>;
}

export function parseProductPath(pathname: string): ParsedProductRoute | null {
  const path = normalizeStorefrontPathname(pathname);

  const canonicalMatch = path.match(/^\/([^/]+)\/([^/]+)\/([^/]+)$/);
  if (canonicalMatch) {
    const brand = decodeRouteSegment(canonicalMatch[1]);
    if (!isReservedSegment(brand)) {
      return {
        view: 'product',
        params: {
          brand,
          slug: decodeRouteSegment(canonicalMatch[2]),
          sku: decodeRouteSegment(canonicalMatch[3]),
        },
      };
    }
  }

  const phase5Match = path.match(/^\/brands\/([^/]+)\/products\/([^/]+)\/([^/]+)$/);
  if (phase5Match) {
    return {
      view: 'product',
      params: {
        brand: decodeRouteSegment(phase5Match[1]),
        slug: decodeRouteSegment(phase5Match[2]),
        sku: decodeRouteSegment(phase5Match[3]),
      },
    };
  }

  const legacyMatch = path.match(/^\/product\/(.+)$/);
  if (legacyMatch) {
    const segment = decodeRouteSegment(legacyMatch[1]);
    return {
      view: 'product',
      params: /^\d+$/.test(segment)
        ? { id: segment }
        : { slug: segment },
    };
  }

  const legacyCategoryMatch = path.match(/^\/([^/]+)\/([^/]+)$/);
  if (legacyCategoryMatch) {
    const categorySlug = decodeRouteSegment(legacyCategoryMatch[1]);
    const productSlug = decodeRouteSegment(legacyCategoryMatch[2]);
    if (!isReservedSegment(categorySlug)) {
      return {
        view: 'product',
        params: { category: categorySlug, slug: productSlug },
      };
    }
  }

  return null;
}

export function isCacheableProductPath(pathname: string): boolean {
  const path = normalizeStorefrontPathname(pathname);
  if (isCanonicalProductPath(path)) return true;
  if (isPhase5ProductPath(path)) return true;
  if (/^\/product\/.+$/.test(path)) return true;

  const legacyCategoryMatch = path.match(/^\/([^/]+)\/([^/]+)$/);
  if (legacyCategoryMatch) {
    const categorySlug = decodeRouteSegment(legacyCategoryMatch[1]);
    return !isReservedSegment(categorySlug);
  }

  return false;
}

export function isLegacyProductPath(pathname: string): boolean {
  const path = normalizeStorefrontPathname(pathname);
  if (isCanonicalProductPath(path)) return false;
  if (isPhase5ProductPath(path)) return true;
  return parseProductPath(path) != null;
}

export function normalizeProductSku(sku: string | undefined | null): string {
  return String(sku || '').trim().toLowerCase();
}
