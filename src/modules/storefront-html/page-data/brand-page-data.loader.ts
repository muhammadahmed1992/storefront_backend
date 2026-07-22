import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { tenantLocalStorage } from '@DataAccess/tenant-context/tenant-context';
import {
  getCurrencyDefinition,
  normalizeCurrencyCode,
} from '@Common/constants/currency.constants';
import { isTenantFeatureEnabled } from '@Common/utils/tenant-features.util';
import { ProductsService } from '@Modules/products/products.service';
import { CategoriesService } from '@Modules/categories/categories.service';
import { BrandsService } from '@Modules/brands/brands.service';
import { CampaignsService } from '@Modules/campaigns/campaigns.service';
import { AdminNavigationService } from '@Modules/admin/admin-navigation.service';
import {
  buildBrandProductsParsedQuery,
  buildParsedQuery,
} from '../utils/parsed-query.factory';
import { campaignDetailPath } from '../utils/storefront-path.util';
import { BrandPageData } from './brand-page-data.types';
import {
  findCampaignForBrandId,
  mapBrandCategoryFilterLink,
  mapBrandFilterLink,
  mapBrandListingProduct,
} from './brand-page.mapper';
import {
  campaignDiscountLabel,
  sortStorefrontCampaigns,
} from './home-page.mapper';

const SSR_BRAND_PAGE_SIZE = 12;

@Injectable()
export class BrandPageDataLoader {
  constructor(
    private readonly productsService: ProductsService,
    private readonly categoriesService: CategoriesService,
    private readonly brandsService: BrandsService,
    private readonly campaignsService: CampaignsService,
    private readonly navigationService: AdminNavigationService,
    private readonly configService: ConfigService,
  ) {}

  async load(tenantId: number, tenantDomain: string, slug: string): Promise<BrandPageData> {
    const brand = await this.brandsService.findBySlug(slug, tenantId);
    const brandId = Number(brand.id);
    const brandSlug = String(brand.slug ?? slug);
    const brandName = String(brand.name ?? brandSlug);

    const store = tenantLocalStorage.getStore();
    const currencyCode = normalizeCurrencyCode(store?.currencyCode);
    const currencySymbol = getCurrencyDefinition(currencyCode).symbol;
    const enabledFeatures = store?.enabledFeatureSlugs ?? [];
    const campaignsEnabled = isTenantFeatureEnabled('campaigns');
    const discountsEnabled = isTenantFeatureEnabled('discounts');

    const assetsBaseUrl = this.configService.get<string>(
      'STOREFRONT_ASSETS_BASE_URL',
      'http://localhost:8080',
    );
    const apiBaseUrl = this.configService.get<string>(
      'STOREFRONT_API_BASE_URL',
      `http://localhost:${this.configService.get<number>('PORT', 3000)}`,
    );

    const [
      productsResult,
      categoriesResult,
      brandsResult,
      navigation,
      campaignsResult,
    ] = await Promise.all([
      this.productsService.findAll(
        { purchasable: true },
        buildBrandProductsParsedQuery(brandId, { pageSize: SSR_BRAND_PAGE_SIZE }),
      ),
      this.categoriesService.findAll(
        tenantId,
        {},
        buildParsedQuery({ pageSize: 100, sortBy: 'display_order', sortDir: 'asc' }),
      ),
      this.brandsService.findAll(
        tenantId,
        {},
        buildParsedQuery({ pageSize: 100, sortBy: 'name', sortDir: 'asc' }),
      ),
      this.navigationService.getNavigation(tenantId),
      campaignsEnabled
        ? this.campaignsService.findActiveForStorefront(
            {},
            buildParsedQuery({ pageSize: 100 }),
          )
        : Promise.resolve({ data: [] as unknown[], pagination: null }),
    ]);

    const rawProducts = (productsResult.data ?? []) as Array<Record<string, unknown>>;
    const rawCategories = (categoriesResult.data ?? []) as Array<Record<string, unknown>>;
    const rawBrands = (brandsResult.data ?? []) as Array<Record<string, unknown>>;
    const rawCampaigns = sortStorefrontCampaigns(
      (campaignsResult.data ?? []) as Array<Record<string, unknown>>,
    );

    const products = rawProducts.map((product) =>
      mapBrandListingProduct(
        product,
        currencyCode,
        assetsBaseUrl,
        apiBaseUrl,
        discountsEnabled,
      ),
    );

    const filterCategories = rawCategories
      .slice(0, 20)
      .map((row) => mapBrandCategoryFilterLink(row, brandSlug));

    const filterBrands = rawBrands
      .slice(0, 20)
      .map((row) => mapBrandFilterLink(row, brandSlug));

    const pagination = productsResult.pagination
      ? {
          page: Number(productsResult.pagination.page ?? 1),
          limit: Number(productsResult.pagination.limit ?? SSR_BRAND_PAGE_SIZE),
          total: Number(productsResult.pagination.total ?? 0),
          totalPages: Number(productsResult.pagination.totalPages ?? 0),
        }
      : null;

    const matchedCampaign = campaignsEnabled
      ? findCampaignForBrandId(brandId, rawCampaigns)
      : null;

    const listingCampaign = matchedCampaign
      ? {
          title: String(matchedCampaign.title ?? ''),
          slug: String(matchedCampaign.slug ?? matchedCampaign.id ?? ''),
          href: campaignDetailPath(String(matchedCampaign.slug ?? matchedCampaign.id ?? '')),
          imageUrl: matchedCampaign.imageUrl ?? matchedCampaign.image_url
            ? String(matchedCampaign.imageUrl ?? matchedCampaign.image_url)
            : null,
          discountLabel: campaignDiscountLabel(matchedCampaign, currencyCode),
        }
      : null;

    const tenantSettings = { currencyCode, currencySymbol };
    const listingContext = {
      primary: 'brand' as const,
      brandSlug,
      page: 1,
      pageSize: SSR_BRAND_PAGE_SIZE,
      sortBy: 'created_at',
      sortDir: 'desc' as const,
      filters: {
        search: '',
        minPrice: '',
        maxPrice: '',
        category: '',
      },
    };

    const seo = {
      title: `${brandName} — StoreFront`,
      description: brand.description
        ? String(brand.description)
        : `Shop ${brandName} at ${tenantDomain}.`,
    };

    return {
      seo,
      tenantSettings,
      enabledFeatures,
      navigation,
      brandSlug,
      brandName,
      brandDescription: brand.description ? String(brand.description) : null,
      products,
      filterCategories,
      filterBrands,
      pagination,
      campaignsEnabled,
      listingCampaign,
      assetsBaseUrl,
      apiBaseUrl,
      bootstrap: {
        page: 'brand',
        preRendered: true,
        brandSlug,
        enabledFeatures,
        tenantSettings,
        navigation,
        brand,
        categories: rawCategories,
        brands: rawBrands,
        products: rawProducts,
        pagination,
        campaigns: rawCampaigns,
        listingContext,
      },
    };
  }
}
