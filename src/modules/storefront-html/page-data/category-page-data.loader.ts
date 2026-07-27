import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ProductsService } from '@Modules/products/products.service';
import { CategoriesService } from '@Modules/categories/categories.service';
import { BrandsService } from '@Modules/brands/brands.service';
import { CampaignsService } from '@Modules/campaigns/campaigns.service';
import { AdminNavigationService } from '@Modules/admin/admin-navigation.service';
import { buildCategoryProductsParsedQuery } from '../utils/parsed-query.factory';
import { CategoryPageData } from './category-page-data.types';
import {
  findCampaignForCategoryId,
  mapCategoryFilterLink,
  mapCategoryListingProduct,
} from './category-page.mapper';
import {
  SSR_LISTING_PAGE_SIZE,
  buildCategoryListingContext,
  buildListingCampaignBanner,
  loadListingCatalogSideData,
  normalizeListingPagination,
  resolveListingLoaderTenantContext,
} from './listing-page-data.loader.helpers';

@Injectable()
export class CategoryPageDataLoader {
  constructor(
    private readonly productsService: ProductsService,
    private readonly categoriesService: CategoriesService,
    private readonly brandsService: BrandsService,
    private readonly campaignsService: CampaignsService,
    private readonly navigationService: AdminNavigationService,
    private readonly configService: ConfigService,
  ) {}

  async load(tenantId: number, tenantDomain: string, slug: string): Promise<CategoryPageData> {
    const category = await this.categoriesService.findBySlug(slug, tenantId);
    const categoryId = Number(category.id);
    const categorySlug = String(category.slug ?? slug);
    const categoryName = String(category.name ?? categorySlug);

    const tenantContext = resolveListingLoaderTenantContext(this.configService);
    const { currencyCode, assetsBaseUrl, apiBaseUrl, discountsEnabled, campaignsEnabled, enabledFeatures } = tenantContext;

    const productsResult = await this.productsService.findAll(
      { purchasable: true },
      buildCategoryProductsParsedQuery(categoryId, { pageSize: SSR_LISTING_PAGE_SIZE }),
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

    const brandIds = Array.isArray(category.brandIds)
      ? category.brandIds.map(Number)
      : [];
    const linkedBrandIdSet = brandIds.length ? new Set(brandIds) : null;
    const sidebarBrands = linkedBrandIdSet
      ? rawBrands.filter((b) => linkedBrandIdSet.has(Number(b.id)))
      : rawBrands;

    const products = rawProducts.map((product) =>
      mapCategoryListingProduct(
        product,
        currencyCode,
        assetsBaseUrl,
        apiBaseUrl,
        discountsEnabled,
      ),
    );

    const filterCategories = rawCategories
      .slice(0, 20)
      .map((row) => mapCategoryFilterLink(row, categorySlug));

    const filterBrands = sidebarBrands
      .slice(0, 20)
      .map((row) => mapCategoryFilterLink(row, null));

    const pagination = normalizeListingPagination(productsResult.pagination, SSR_LISTING_PAGE_SIZE);

    const matchedCampaign = campaignsEnabled
      ? findCampaignForCategoryId(categoryId, rawCampaigns)
      : null;

    const listingCampaign = buildListingCampaignBanner(matchedCampaign, currencyCode);
    const tenantSettings = {
      currencyCode: tenantContext.currencyCode,
      currencySymbol: tenantContext.currencySymbol,
    };
    const listingContext = buildCategoryListingContext(categorySlug);

    const seo = {
      title: `${categoryName} — StoreFront`,
      description: category.description
        ? String(category.description)
        : `Shop ${categoryName} at ${tenantDomain}.`,
    };

    return {
      seo,
      tenantSettings,
      enabledFeatures,
      navigation,
      categorySlug,
      categoryName,
      categoryDescription: category.description ? String(category.description) : null,
      products,
      filterCategories,
      filterBrands,
      pagination,
      campaignsEnabled,
      listingCampaign,
      assetsBaseUrl,
      apiBaseUrl,
      bootstrap: {
        page: 'category',
        preRendered: true,
        categorySlug,
        enabledFeatures,
        tenantSettings,
        navigation,
        category,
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
