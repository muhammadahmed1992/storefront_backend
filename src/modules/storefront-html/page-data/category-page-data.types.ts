import {
  HomePageNavigation,
  HomePageSeo,
  HomePageTenantSettings,
} from './home-page-data.types';

export interface CategoryListingProductCard {
  id: number;
  name: string;
  slug: string;
  href: string;
  imageUrl: string;
  brandName: string;
  price: number;
  priceFormatted: string;
  mrpFormatted: string | null;
  showDiscount: boolean;
  discountPercent: number;
  isPurchasable: boolean;
  variantId: number | null;
  stockQuantity: number;
}

export interface CategoryFilterLink {
  id: number;
  name: string;
  slug: string;
  href: string;
  active: boolean;
}

export interface CategoryPageListingContext {
  primary: 'category';
  categorySlug: string;
  page: number;
  pageSize: number;
  sortBy: string;
  sortDir: 'asc' | 'desc';
  filters: {
    search: string;
    minPrice: string;
    maxPrice: string;
    brand: string;
  };
}

/** Serializable payload embedded for SPA reuse on first category paint. */
export interface CategoryPageBootstrapPayload {
  page: 'category';
  preRendered: true;
  categorySlug: string;
  enabledFeatures: string[];
  tenantSettings: HomePageTenantSettings;
  navigation: HomePageNavigation;
  category: unknown;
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
  listingContext: CategoryPageListingContext;
}

export interface CategoryPageData {
  seo: HomePageSeo;
  tenantSettings: HomePageTenantSettings;
  enabledFeatures: string[];
  navigation: HomePageNavigation;
  categorySlug: string;
  categoryName: string;
  categoryDescription: string | null;
  products: CategoryListingProductCard[];
  filterCategories: CategoryFilterLink[];
  filterBrands: CategoryFilterLink[];
  pagination: CategoryPageBootstrapPayload['pagination'];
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
  bootstrap: CategoryPageBootstrapPayload;
}
