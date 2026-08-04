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

export const PRODUCT_QUERY_PARAMS = Object.freeze({
  SKU: contract.queryParams.sku,
});

function enc(value: string): string {
  return encodeURIComponent(String(value));
}

export function isReservedSegment(segment: string): boolean {
  return RESERVED_SEGMENTS.has(String(segment || '').toLowerCase());
}

export function buildProductDetailPath(
  categorySlug: string,
  productSlug: string,
  query: Record<string, string | undefined> = {},
): string {
  let base: string;
  if (productSlug && categorySlug && !isReservedSegment(categorySlug)) {
    base = `/${enc(categorySlug)}/${enc(productSlug)}`;
  } else if (productSlug) {
    base = `/product/${enc(productSlug)}`;
  } else {
    return '/products';
  }

  const sku = query.sku ?? query[PRODUCT_QUERY_PARAMS.SKU];
  if (sku) {
    return `${base}?${PRODUCT_QUERY_PARAMS.SKU}=${enc(sku)}`;
  }
  return base;
}

export function buildLegacyProductPath(slugOrId: string | number): string {
  return `/product/${enc(String(slugOrId))}`;
}

export interface ParsedProductRoute {
  view: 'product';
  params: Record<string, string>;
}

export function parseProductPath(pathname: string): ParsedProductRoute | null {
  const path = normalizeStorefrontPathname(pathname);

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

  const canonicalMatch = path.match(/^\/([^/]+)\/([^/]+)$/);
  if (canonicalMatch) {
    const categorySlug = decodeRouteSegment(canonicalMatch[1]);
    const productSlug = decodeRouteSegment(canonicalMatch[2]);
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
  if (/^\/product\/.+$/.test(path)) return true;

  const canonicalMatch = path.match(/^\/([^/]+)\/([^/]+)$/);
  if (canonicalMatch) {
    const categorySlug = decodeRouteSegment(canonicalMatch[1]);
    return !isReservedSegment(categorySlug);
  }

  return false;
}

export function normalizeProductSku(sku: string | undefined | null): string {
  return String(sku || '').trim().toLowerCase();
}
