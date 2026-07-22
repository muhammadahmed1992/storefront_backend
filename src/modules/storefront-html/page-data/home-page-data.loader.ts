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
import { CampaignsService } from '@Modules/campaigns/campaigns.service';
import { AdminNavigationService } from '@Modules/admin/admin-navigation.service';
import { buildParsedQuery } from '../utils/parsed-query.factory';
import { HomePageData } from './home-page-data.types';
import {
  mapHomeFeaturedCampaign,
  mapHomeFeaturedCategory,
  mapHomeFeaturedProduct,
  sortStorefrontCampaigns,
} from './home-page.mapper';

@Injectable()
export class HomePageDataLoader {
  constructor(
    private readonly productsService: ProductsService,
    private readonly categoriesService: CategoriesService,
    private readonly campaignsService: CampaignsService,
    private readonly navigationService: AdminNavigationService,
    private readonly configService: ConfigService,
  ) {}

  async load(tenantId: number, tenantDomain: string): Promise<HomePageData> {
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

    const [productsResult, categoriesResult, navigation, campaignsResult] = await Promise.all([
      this.productsService.findAll(
        { purchasable: true },
        buildParsedQuery({ pageSize: 20, sortBy: 'created_at', sortDir: 'desc' }),
      ),
      this.categoriesService.findAll(
        tenantId,
        {},
        buildParsedQuery({ pageSize: 8, sortBy: 'display_order', sortDir: 'asc' }),
      ),
      this.navigationService.getNavigation(tenantId),
      campaignsEnabled
        ? this.campaignsService.findActiveForStorefront(
            {},
            buildParsedQuery({ pageSize: 6 }),
          )
        : Promise.resolve({ data: [] as unknown[] }),
    ]);

    const rawProducts = (productsResult.data ?? []) as Array<Record<string, unknown>>;
    const rawCategories = (categoriesResult.data ?? []) as Array<Record<string, unknown>>;
    const rawCampaigns = sortStorefrontCampaigns(
      (campaignsResult.data ?? []) as Array<Record<string, unknown>>,
    );

    const featuredProducts = rawProducts.map((product) =>
      mapHomeFeaturedProduct(
        product,
        currencyCode,
        assetsBaseUrl,
        apiBaseUrl,
        discountsEnabled,
      ),
    );

    const featuredCategories = rawCategories.map((category) =>
      mapHomeFeaturedCategory(category),
    );

    const featuredCampaigns = rawCampaigns.map((campaign) =>
      mapHomeFeaturedCampaign(campaign, currencyCode, apiBaseUrl),
    );

    const tenantSettings = { currencyCode, currencySymbol };
    const seo = {
      title: 'StoreFront — Skincare & Beauty',
      description: `Shop premium beauty and skincare at ${tenantDomain}.`,
    };

    return {
      seo,
      tenantSettings,
      enabledFeatures,
      navigation,
      featuredProducts,
      featuredCategories,
      featuredCampaigns,
      campaignsEnabled,
      assetsBaseUrl,
      apiBaseUrl,
      bootstrap: {
        page: 'home',
        preRendered: true,
        enabledFeatures,
        tenantSettings,
        navigation,
        featuredProducts: rawProducts,
        featuredCategories: rawCategories,
        featuredCampaigns: rawCampaigns,
      },
    };
  }
}
