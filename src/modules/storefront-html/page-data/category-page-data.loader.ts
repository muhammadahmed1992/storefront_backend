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
  buildCategoryProductsParsedQuery,
  buildParsedQuery,
} from '../utils/parsed-query.factory';
import { campaignDetailPath } from '../utils/storefront-path.util';
import { CategoryPageData } from './category-page-data.types';
import {
  findCampaignForCategoryId,
  mapCategoryFilterLink,
  mapCategoryListingProduct,
} from './category-page.mapper';
import {
  campaignDiscountLabel,
  sortStorefrontCampaigns,
} from './home-page.mapper';

const SSR_CATEGORY_PAGE_SIZE = 12;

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
        buildCategoryProductsParsedQuery(categoryId, { pageSize: SSR_CATEGORY_PAGE_SIZE }),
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

    const pagination = productsResult.pagination
      ? {
          page: Number(productsResult.pagination.page ?? 1),
          limit: Number(productsResult.pagination.limit ?? SSR_CATEGORY_PAGE_SIZE),
          total: Number(productsResult.pagination.total ?? 0),
          totalPages: Number(productsResult.pagination.totalPages ?? 0),
        }
      : null;

    const matchedCampaign = campaignsEnabled
      ? findCampaignForCategoryId(categoryId, rawCampaigns)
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
      primary: 'category' as const,
      categorySlug,
      page: 1,
      pageSize: SSR_CATEGORY_PAGE_SIZE,
      sortBy: 'created_at',
      sortDir: 'desc' as const,
      filters: {
        search: '',
        minPrice: '',
        maxPrice: '',
        brand: '',
      },
    };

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
