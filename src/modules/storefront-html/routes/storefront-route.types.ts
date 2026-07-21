import { StorefrontPageType } from './storefront-page-type.enum';

export interface StorefrontRouteParams {
  slug?: string;
  categorySlug?: string;
  productSlug?: string;
  legacyId?: string;
}

export interface ResolvedStorefrontRoute {
  /** Original normalized pathname (no query string). */
  pathname: string;
  pageType: StorefrontPageType | null;
  params: StorefrontRouteParams;
  /** Whether this route participates in server HTML cache/regeneration. */
  cacheable: boolean;
  /** Dynamic routes (cart, checkout, admin, etc.) are handled by the SPA. */
  isDynamicSpaRoute: boolean;
}
