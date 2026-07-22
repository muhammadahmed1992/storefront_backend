import { Injectable, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { tenantLocalStorage } from '@DataAccess/tenant-context/tenant-context';
import {
  getCurrencyDefinition,
  normalizeCurrencyCode,
} from '@Common/constants/currency.constants';
import { isTenantFeatureEnabled } from '@Common/utils/tenant-features.util';
import { CampaignsService } from '@Modules/campaigns/campaigns.service';
import { AdminNavigationService } from '@Modules/admin/admin-navigation.service';
import { buildParsedQuery } from '../utils/parsed-query.factory';
import { CampaignPageData } from './campaign-page-data.types';
import {
  campaignEndsInDaysLabel,
  formatCampaignPeriodLabel,
  mapCampaignDiscountLabel,
  mapCampaignListingProduct,
} from './campaign-page.mapper';
import { sortStorefrontCampaigns } from './home-page.mapper';
import { resolveCampaignBannerUrl } from './campaign-page.mapper';

const SSR_CAMPAIGN_PAGE_SIZE = 24;

@Injectable()
export class CampaignPageDataLoader {
  constructor(
    private readonly campaignsService: CampaignsService,
    private readonly navigationService: AdminNavigationService,
    private readonly configService: ConfigService,
  ) {}

  async load(tenantId: number, tenantDomain: string, slug: string): Promise<CampaignPageData> {
    if (!isTenantFeatureEnabled('campaigns')) {
      throw new NotFoundException(`Campaign "${slug}" not found`);
    }

    const campaign = await this.campaignsService.findActiveBySlug(slug);
    const campaignSlug = String(campaign.slug ?? slug);
    const campaignTitle = String(campaign.title ?? campaignSlug);
    const campaignRecord = campaign as unknown as Record<string, unknown>;

    const store = tenantLocalStorage.getStore();
    const currencyCode = normalizeCurrencyCode(store?.currencyCode);
    const currencySymbol = getCurrencyDefinition(currencyCode).symbol;
    const enabledFeatures = store?.enabledFeatureSlugs ?? [];
    const discountsEnabled = isTenantFeatureEnabled('discounts');

    const assetsBaseUrl = this.configService.get<string>(
      'STOREFRONT_ASSETS_BASE_URL',
      'http://localhost:8080',
    );
    const apiBaseUrl = this.configService.get<string>(
      'STOREFRONT_API_BASE_URL',
      `http://localhost:${this.configService.get<number>('PORT', 3000)}`,
    );

    const parsedQuery = buildParsedQuery({
      page: 1,
      pageSize: SSR_CAMPAIGN_PAGE_SIZE,
      sortBy: 'created_at',
      sortDir: 'desc',
    });

    const [productsResult, navigation, campaignsResult] = await Promise.all([
      this.campaignsService.findProductsForCampaignSlug(
        slug,
        { purchasable: true },
        parsedQuery,
      ),
      this.navigationService.getNavigation(tenantId),
      this.campaignsService.findActiveForStorefront(
        {},
        buildParsedQuery({ pageSize: 100 }),
      ),
    ]);

    const rawProducts = (productsResult.data ?? []) as Array<Record<string, unknown>>;
    const rawCampaigns = sortStorefrontCampaigns(
      (campaignsResult.data ?? []) as unknown as Array<Record<string, unknown>>,
    );

    const products = rawProducts.map((product) =>
      mapCampaignListingProduct(
        product,
        currencyCode,
        assetsBaseUrl,
        apiBaseUrl,
        discountsEnabled,
      ),
    );

    const pagination = productsResult.pagination
      ? {
          page: Number(productsResult.pagination.page ?? 1),
          limit: Number(productsResult.pagination.limit ?? SSR_CAMPAIGN_PAGE_SIZE),
          total: Number(productsResult.pagination.total ?? 0),
          totalPages: Number(productsResult.pagination.totalPages ?? 0),
        }
      : null;

    const tenantSettings = { currencyCode, currencySymbol };
    const listingContext = {
      primary: 'campaign' as const,
      campaignSlug,
      page: 1,
      pageSize: SSR_CAMPAIGN_PAGE_SIZE,
    };

    const seo = {
      title: `${campaignTitle} — StoreFront`,
      description: campaign.description
        ? String(campaign.description)
        : `${mapCampaignDiscountLabel(campaignRecord, currencyCode)} — ${tenantDomain}`,
    };

    const bannerUrl = campaign.imageUrl
      ? resolveCampaignBannerUrl(String(campaign.imageUrl), assetsBaseUrl, apiBaseUrl)
      : null;

    return {
      seo,
      tenantSettings,
      enabledFeatures,
      navigation,
      campaignSlug,
      campaignTitle,
      campaignDescription: campaign.description ? String(campaign.description) : null,
      discountLabel: mapCampaignDiscountLabel(campaignRecord, currencyCode),
      periodLabel: formatCampaignPeriodLabel(campaign.validFrom, campaign.validUntil),
      endsLabel: campaignEndsInDaysLabel(campaign.validUntil),
      bannerUrl,
      products,
      pagination,
      assetsBaseUrl,
      apiBaseUrl,
      bootstrap: {
        page: 'campaign',
        preRendered: true,
        campaignSlug,
        enabledFeatures,
        tenantSettings,
        navigation,
        campaign,
        campaigns: rawCampaigns,
        products: rawProducts,
        pagination,
        listingContext,
      },
    };
  }
}
