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
  buildParsedQuery,
  buildProductsHubParsedQuery,
} from '../utils/parsed-query.factory';
import { ProductsPageData } from './products-page-data.types';
import {
  mapProductsHubBrandFilterLink,
  mapProductsHubCategoryFilterLink,
  mapProductsListingProduct,
} from './products-page.mapper';
import { sortStorefrontCampaigns } from './home-page.mapper';

const SSR_PRODUCTS_PAGE_SIZE = 12;

@Injectable()
export class ProductsPageDataLoader {
  constructor(
    private readonly productsService: ProductsService,
    private readonly categoriesService: CategoriesService,
    private readonly brandsService: BrandsService,
    private readonly campaignsService: CampaignsService,
    private readonly navigationService: AdminNavigationService,
    private readonly configService: ConfigService,
  ) {}

  async load(tenantId: number, tenantDomain: string): Promise<ProductsPageData> {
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
        buildProductsHubParsedQuery({ pageSize: SSR_PRODUCTS_PAGE_SIZE }),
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
      mapProductsListingProduct(
        product,
        currencyCode,
        assetsBaseUrl,
        apiBaseUrl,
        discountsEnabled,
      ),
    );

    const filterCategories = rawCategories
      .slice(0, 20)
      .map((row) => mapProductsHubCategoryFilterLink(row));

    const filterBrands = rawBrands
      .slice(0, 20)
      .map((row) => mapProductsHubBrandFilterLink(row));

    const pagination = productsResult.pagination
      ? {
          page: Number(productsResult.pagination.page ?? 1),
          limit: Number(productsResult.pagination.limit ?? SSR_PRODUCTS_PAGE_SIZE),
          total: Number(productsResult.pagination.total ?? 0),
          totalPages: Number(productsResult.pagination.totalPages ?? 0),
        }
      : null;

    const tenantSettings = { currencyCode, currencySymbol };
    const listingContext = {
      primary: 'products' as const,
      page: 1,
      pageSize: SSR_PRODUCTS_PAGE_SIZE,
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

    const seo = {
      title: 'All Products — StoreFront',
      description: `Browse all products at ${tenantDomain}.`,
    };

    return {
      seo,
      tenantSettings,
      enabledFeatures,
      navigation,
      products,
      filterCategories,
      filterBrands,
      pagination,
      assetsBaseUrl,
      apiBaseUrl,
      bootstrap: {
        page: 'products',
        preRendered: true,
        enabledFeatures,
        tenantSettings,
        navigation,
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
