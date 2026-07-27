import {
  CategoryFilterLink,
  CategoryListingProductCard,
} from './category-page-data.types';
import {
  HomePageNavigation,
  HomePageSeo,
  HomePageTenantSettings,
} from './home-page-data.types';

export interface ProductsPageListingContext {
  primary: 'products';
  page: number;
  pageSize: number;
  sortBy: string;
  sortDir: 'asc' | 'desc';
  filters: {
    search: string;
    minPrice: string;
    maxPrice: string;
    category: string;
    brand: string;
  };
}

/** Serializable payload embedded for SPA reuse on first /products paint. */
export interface ProductsPageBootstrapPayload {
  page: 'products';
  preRendered: true;
  enabledFeatures: string[];
  tenantSettings: HomePageTenantSettings;
  navigation: HomePageNavigation;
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
  listingContext: ProductsPageListingContext;
}

export interface ProductsPageData {
  seo: HomePageSeo;
  tenantSettings: HomePageTenantSettings;
  enabledFeatures: string[];
  navigation: HomePageNavigation;
  products: CategoryListingProductCard[];
  filterCategories: CategoryFilterLink[];
  filterBrands: CategoryFilterLink[];
  pagination: ProductsPageBootstrapPayload['pagination'];
  assetsBaseUrl: string;
  apiBaseUrl: string;
  bootstrap: ProductsPageBootstrapPayload;
}
