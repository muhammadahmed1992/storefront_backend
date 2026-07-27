import { StorefrontPageType } from '../routes/storefront-page-type.enum';
import { ResolvedStorefrontRoute } from '../routes/storefront-route.types';

export interface StorefrontRenderContext {
  tenantId: number;
  tenantDomain: string;
  route: ResolvedStorefrontRoute;
  pageType: StorefrontPageType;
}

export interface StorefrontPageRenderer {
  readonly pageType: StorefrontPageType;
  render(context: StorefrontRenderContext): Promise<string>;
}

export interface RenderedStorefrontPage {
  html: string;
  pageType: StorefrontPageType;
}
