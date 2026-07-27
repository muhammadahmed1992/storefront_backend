import {
  HomePageNavigation,
  HomePageSeo,
  HomePageTenantSettings,
} from './home-page-data.types';
import { CategoryListingProductCard, CategoryFilterLink } from './category-page-data.types';

export type BrandListingProductCard = CategoryListingProductCard;
export type BrandFilterLink = CategoryFilterLink;

export interface BrandPageListingContext {
  primary: 'brand';
  brandSlug: string;
  page: number;
  pageSize: number;
  sortBy: string;
  sortDir: 'asc' | 'desc';
  filters: {
    search: string;
    minPrice: string;
    maxPrice: string;
    category: string;
  };
}

/** Serializable payload embedded for SPA reuse on first brand paint. */
export interface BrandPageBootstrapPayload {
  page: 'brand';
  preRendered: true;
  brandSlug: string;
  enabledFeatures: string[];
  tenantSettings: HomePageTenantSettings;
  navigation: HomePageNavigation;
  brand: unknown;
  categories: unknown[];
  brands: unknown[];
  products: unknown[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  } | null;
  campaigns: unknown[];
  listingContext: BrandPageListingContext;
}

export interface BrandPageData {
  seo: HomePageSeo;
  tenantSettings: HomePageTenantSettings;
  enabledFeatures: string[];
  navigation: HomePageNavigation;
  brandSlug: string;
  brandName: string;
  brandDescription: string | null;
  products: BrandListingProductCard[];
  filterCategories: BrandFilterLink[];
  filterBrands: BrandFilterLink[];
  pagination: BrandPageBootstrapPayload['pagination'];
  campaignsEnabled: boolean;
  listingCampaign: {
    title: string;
    slug: string;
    href: string;
    imageUrl: string | null;
    discountLabel: string;
  } | null;
  assetsBaseUrl: string;
  apiBaseUrl: string;
  bootstrap: BrandPageBootstrapPayload;
}
