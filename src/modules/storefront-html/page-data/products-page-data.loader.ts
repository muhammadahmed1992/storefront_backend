import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ProductsService } from '@Modules/products/products.service';
import { CategoriesService } from '@Modules/categories/categories.service';
import { BrandsService } from '@Modules/brands/brands.service';
import { CampaignsService } from '@Modules/campaigns/campaigns.service';
import { AdminNavigationService } from '@Modules/admin/admin-navigation.service';
import { buildProductsHubParsedQuery } from '../utils/parsed-query.factory';
import { ProductsPageData } from './products-page-data.types';
import {
  mapProductsHubBrandFilterLink,
  mapProductsHubCategoryFilterLink,
  mapProductsListingProduct,
} from './products-page.mapper';
import {
  SSR_LISTING_PAGE_SIZE,
  buildProductsHubListingContext,
  loadListingCatalogSideData,
  normalizeListingPagination,
  resolveListingLoaderTenantContext,
} from './listing-page-data.loader.helpers';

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
    const tenantContext = resolveListingLoaderTenantContext(this.configService);
    const { currencyCode, assetsBaseUrl, apiBaseUrl, discountsEnabled, campaignsEnabled, enabledFeatures } = tenantContext;

    const productsResult = await this.productsService.findAll(
      { purchasable: true },
      buildProductsHubParsedQuery({ pageSize: SSR_LISTING_PAGE_SIZE }),
    );

    const catalogSideData = await loadListingCatalogSideData(
      tenantId,
      {
        categoriesService: this.categoriesService,
        brandsService: this.brandsService,
        campaignsService: this.campaignsService,
        navigationService: this.navigationService,
      },
      campaignsEnabled,
    );

    const { rawCategories, rawBrands, rawCampaigns, navigation } = catalogSideData;
    const rawProducts = (productsResult.data ?? []) as Array<Record<string, unknown>>;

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

    const pagination = normalizeListingPagination(productsResult.pagination, SSR_LISTING_PAGE_SIZE);
    const tenantSettings = {
      currencyCode: tenantContext.currencyCode,
      currencySymbol: tenantContext.currencySymbol,
    };
    const listingContext = buildProductsHubListingContext();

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
