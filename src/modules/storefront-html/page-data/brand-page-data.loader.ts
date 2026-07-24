import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ProductsService } from '@Modules/products/products.service';
import { CategoriesService } from '@Modules/categories/categories.service';
import { BrandsService } from '@Modules/brands/brands.service';
import { CampaignsService } from '@Modules/campaigns/campaigns.service';
import { AdminNavigationService } from '@Modules/admin/admin-navigation.service';
import { buildBrandProductsParsedQuery } from '../utils/parsed-query.factory';
import { BrandPageData } from './brand-page-data.types';
import {
  findCampaignForBrandId,
  mapBrandCategoryFilterLink,
  mapBrandFilterLink,
  mapBrandListingProduct,
} from './brand-page.mapper';
import {
  SSR_LISTING_PAGE_SIZE,
  buildBrandListingContext,
  buildListingCampaignBanner,
  loadListingCatalogSideData,
  normalizeListingPagination,
  resolveListingLoaderTenantContext,
} from './listing-page-data.loader.helpers';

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

    const tenantContext = resolveListingLoaderTenantContext(this.configService);
    const { currencyCode, assetsBaseUrl, apiBaseUrl, discountsEnabled, campaignsEnabled, enabledFeatures } = tenantContext;

    const productsResult = await this.productsService.findAll(
      { purchasable: true },
      buildBrandProductsParsedQuery(brandId, { pageSize: SSR_LISTING_PAGE_SIZE }),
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

    const pagination = normalizeListingPagination(productsResult.pagination, SSR_LISTING_PAGE_SIZE);

    const matchedCampaign = campaignsEnabled
      ? findCampaignForBrandId(brandId, rawCampaigns)
      : null;

    const listingCampaign = buildListingCampaignBanner(matchedCampaign, currencyCode);
    const tenantSettings = {
      currencyCode: tenantContext.currencyCode,
      currencySymbol: tenantContext.currencySymbol,
    };
    const listingContext = buildBrandListingContext(brandSlug);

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
