import { ConfigService } from '@nestjs/config';
import { tenantLocalStorage } from '@DataAccess/tenant-context/tenant-context';
import {
  getCurrencyDefinition,
  normalizeCurrencyCode,
} from '@Common/constants/currency.constants';
import { isTenantFeatureEnabled } from '@Common/utils/tenant-features.util';
import { CategoriesService } from '@Modules/categories/categories.service';
import { BrandsService } from '@Modules/brands/brands.service';
import { CampaignsService } from '@Modules/campaigns/campaigns.service';
import { AdminNavigationService } from '@Modules/admin/admin-navigation.service';
import { buildParsedQuery } from '../utils/parsed-query.factory';
import { campaignDetailPath } from '../utils/storefront-path.util';
import { campaignDiscountLabel, sortStorefrontCampaigns } from './home-page.mapper';
import { HomePageNavigation } from './home-page-data.types';

export const SSR_LISTING_PAGE_SIZE = 12;

export interface ListingLoaderTenantContext {
  currencyCode: string;
  currencySymbol: string;
  enabledFeatures: string[];
  campaignsEnabled: boolean;
  discountsEnabled: boolean;
  assetsBaseUrl: string;
  apiBaseUrl: string;
}

export interface ListingPagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface ListingCampaignBanner {
  title: string;
  slug: string;
  href: string;
  imageUrl: string | null;
  discountLabel: string;
}

export interface ListingCatalogSideData {
  rawCategories: Array<Record<string, unknown>>;
  rawBrands: Array<Record<string, unknown>>;
  rawCampaigns: Array<Record<string, unknown>>;
  navigation: HomePageNavigation;
}

export function resolveListingLoaderTenantContext(
  configService: ConfigService,
): ListingLoaderTenantContext {
  const store = tenantLocalStorage.getStore();
  const currencyCode = normalizeCurrencyCode(store?.currencyCode);
  const currencySymbol = getCurrencyDefinition(currencyCode).symbol;

  return {
    currencyCode,
    currencySymbol,
    enabledFeatures: store?.enabledFeatureSlugs ?? [],
    campaignsEnabled: isTenantFeatureEnabled('campaigns'),
    discountsEnabled: isTenantFeatureEnabled('discounts'),
    assetsBaseUrl: configService.get<string>(
      'STOREFRONT_ASSETS_BASE_URL',
      'http://localhost:8080',
    ),
    apiBaseUrl: configService.get<string>(
      'STOREFRONT_API_BASE_URL',
      `http://localhost:${configService.get<number>('PORT', 3000)}`,
    ),
  };
}

export async function loadListingCatalogSideData(
  tenantId: number,
  deps: {
    categoriesService: CategoriesService;
    brandsService: BrandsService;
    campaignsService: CampaignsService;
    navigationService: AdminNavigationService;
  },
  campaignsEnabled: boolean,
): Promise<ListingCatalogSideData> {
  const [categoriesResult, brandsResult, navigation, campaignsResult] = await Promise.all([
    deps.categoriesService.findAll(
      tenantId,
      {},
      buildParsedQuery({ pageSize: 100, sortBy: 'display_order', sortDir: 'asc' }),
    ),
    deps.brandsService.findAll(
      tenantId,
      {},
      buildParsedQuery({ pageSize: 100, sortBy: 'name', sortDir: 'asc' }),
    ),
    deps.navigationService.getNavigation(tenantId),
    campaignsEnabled
      ? deps.campaignsService.findActiveForStorefront(
          {},
          buildParsedQuery({ pageSize: 100 }),
        )
      : Promise.resolve({ data: [] as unknown[], pagination: null }),
  ]);

  return {
    rawCategories: (categoriesResult.data ?? []) as Array<Record<string, unknown>>,
    rawBrands: (brandsResult.data ?? []) as Array<Record<string, unknown>>,
    rawCampaigns: sortStorefrontCampaigns(
      (campaignsResult.data ?? []) as Array<Record<string, unknown>>,
    ),
    navigation,
  };
}

export function normalizeListingPagination(
  pagination: {
    page?: number;
    limit?: number;
    total?: number;
    totalPages?: number;
  } | null | undefined,
  defaultPageSize: number,
): ListingPagination | null {
  if (!pagination) return null;
  return {
    page: Number(pagination.page ?? 1),
    limit: Number(pagination.limit ?? defaultPageSize),
    total: Number(pagination.total ?? 0),
    totalPages: Number(pagination.totalPages ?? 0),
  };
}

export function buildListingCampaignBanner(
  matchedCampaign: Record<string, unknown> | null,
  currencyCode: string,
): ListingCampaignBanner | null {
  if (!matchedCampaign) return null;
  return {
    title: String(matchedCampaign.title ?? ''),
    slug: String(matchedCampaign.slug ?? matchedCampaign.id ?? ''),
    href: campaignDetailPath(String(matchedCampaign.slug ?? matchedCampaign.id ?? '')),
    imageUrl: matchedCampaign.imageUrl ?? matchedCampaign.image_url
      ? String(matchedCampaign.imageUrl ?? matchedCampaign.image_url)
      : null,
    discountLabel: campaignDiscountLabel(matchedCampaign, currencyCode),
  };
}

export function buildCategoryListingContext(categorySlug: string, pageSize = SSR_LISTING_PAGE_SIZE) {
  return {
    primary: 'category' as const,
    categorySlug,
    page: 1,
    pageSize,
    sortBy: 'created_at',
    sortDir: 'desc' as const,
    filters: {
      search: '',
      minPrice: '',
      maxPrice: '',
      brand: '',
    },
  };
}

export function buildBrandListingContext(brandSlug: string, pageSize = SSR_LISTING_PAGE_SIZE) {
  return {
    primary: 'brand' as const,
    brandSlug,
    page: 1,
    pageSize,
    sortBy: 'created_at',
    sortDir: 'desc' as const,
    filters: {
      search: '',
      minPrice: '',
      maxPrice: '',
      category: '',
    },
  };
}

export function buildProductsHubListingContext(pageSize = SSR_LISTING_PAGE_SIZE) {
  return {
    primary: 'products' as const,
    page: 1,
    pageSize,
    sortBy: 'created_at',
    sortDir: 'desc' as const,
    filters: {
      search: '',
      minPrice: '',
      maxPrice: '',
      category: '',
      brand: '',
    },
  };
}
