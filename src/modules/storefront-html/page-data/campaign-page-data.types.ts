import {
  HomePageNavigation,
  HomePageSeo,
  HomePageTenantSettings,
} from './home-page-data.types';
import { BrandListingProductCard } from './brand-page-data.types';

export type CampaignListingProductCard = BrandListingProductCard;

export interface CampaignPageListingContext {
  primary: 'campaign';
  campaignSlug: string;
  page: number;
  pageSize: number;
}

/** Serializable payload embedded for SPA reuse on first campaign paint. */
export interface CampaignPageBootstrapPayload {
  page: 'campaign';
  preRendered: true;
  campaignSlug: string;
  enabledFeatures: string[];
  tenantSettings: HomePageTenantSettings;
  navigation: HomePageNavigation;
  campaign: unknown;
  campaigns: unknown[];
  products: unknown[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  } | null;
  listingContext: CampaignPageListingContext;
}

export interface CampaignPageData {
  seo: HomePageSeo;
  tenantSettings: HomePageTenantSettings;
  enabledFeatures: string[];
  navigation: HomePageNavigation;
  campaignSlug: string;
  campaignTitle: string;
  campaignDescription: string | null;
  discountLabel: string;
  periodLabel: string;
  endsLabel: string | null;
  bannerUrl: string | null;
  products: CampaignListingProductCard[];
  pagination: CampaignPageBootstrapPayload['pagination'];
  assetsBaseUrl: string;
  apiBaseUrl: string;
  bootstrap: CampaignPageBootstrapPayload;
}
