import {
  HomePageNavigation,
  HomePageSeo,
  HomePageTenantSettings,
} from './home-page-data.types';
import { BrandListingProductCard } from './brand-page-data.types';

export type RelatedProductCard = BrandListingProductCard;

export interface ProductPageListingContext {
  primary: 'product';
  productSlug: string;
  brandSlug: string;
  categorySlug: string;
  selectedVariantId: number | null;
  sku: string;
}

export interface ProductPageBootstrapPayload {
  page: 'product';
  preRendered: true;
  productSlug: string;
  brandSlug: string;
  categorySlug: string;
  enabledFeatures: string[];
  tenantSettings: HomePageTenantSettings;
  navigation: HomePageNavigation;
  product: unknown;
  relatedProducts: unknown[];
  campaigns: unknown[];
  productCampaign: unknown | null;
  listingContext: ProductPageListingContext;
}

export interface ProductPageData {
  seo: HomePageSeo;
  tenantSettings: HomePageTenantSettings;
  enabledFeatures: string[];
  navigation: HomePageNavigation;
  productSlug: string;
  categorySlug: string;
  brandSlug: string;
  product: Record<string, unknown>;
  relatedProducts: RelatedProductCard[];
  productCampaign: Record<string, unknown> | null;
  campaigns: Array<Record<string, unknown>>;
  selectedVariantId: number | null;
  galleryUrls: string[];
  assetsBaseUrl: string;
  apiBaseUrl: string;
  discountsEnabled: boolean;
  bootstrap: ProductPageBootstrapPayload;
}
