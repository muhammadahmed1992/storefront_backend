import { RequestMethod } from '@nestjs/common';

/** Legacy route list — HTML is served via StorefrontHtmlMiddleware, not prefix excludes. */
export const STOREFRONT_HTML_ROUTE_EXCLUDES = [
  { path: '', method: RequestMethod.GET },
  { path: 'products', method: RequestMethod.GET },
  { path: 'categories', method: RequestMethod.GET },
  { path: 'categories/:slug', method: RequestMethod.GET },
  { path: 'brands', method: RequestMethod.GET },
  { path: 'brands/:slug', method: RequestMethod.GET },
  { path: 'campaigns', method: RequestMethod.GET },
  { path: 'campaigns/:slug', method: RequestMethod.GET },
  { path: 'product/:slugOrId', method: RequestMethod.GET },
  { path: ':categorySlug/:productSlug', method: RequestMethod.GET },
] as const;

export const STOREFRONT_HTML_ENABLED_ENV = 'STOREFRONT_HTML_ENABLED';
