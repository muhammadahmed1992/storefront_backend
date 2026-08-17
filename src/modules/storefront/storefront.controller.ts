import { Controller, Get, Query, Param, UseGuards } from '@nestjs/common';
import { ApiHeader, ApiOperation, ApiParam, ApiTags } from '@nestjs/swagger';
import { GetTenant } from '@Decorators/context.decorator';
import { TenantContext } from '@Common/interfaces/request-context.interface';
import { tenantLocalStorage } from '@DataAccess/tenant-context/tenant-context';
import { FeatureGuard } from '@Common/guards/feature.guard';
import { RequireFeature } from '@Common/decorators/require-feature.decorator';
import { AdminNavigationService } from '../admin/admin-navigation.service';
import { AdminSettingsService } from '../admin/admin-settings.service';
import { CampaignsService } from '../campaigns/campaigns.service';
import { CampaignListQueryDto } from '../campaigns/dto/campaign-list-query.dto';
import { ProductListQueryDto } from '../products/dto/product-list-query.dto';
import { ReviewsService } from '../reviews/reviews.service';
import { ReviewQueryDto } from '../reviews/dto/reviews.dto';
import { ParsedQueryParam } from '@Common/decorators/parsed-query.decorator';
import { ParsedQuery } from '@Common/query/parsed-query.types';

@ApiTags('Storefront')
@ApiHeader({ name: 'X-Tenant-Domain', description: 'Tenant domain', required: true })
@Controller('storefront')
export class StorefrontController {
  constructor(
    private readonly navigationService: AdminNavigationService,
    private readonly settingsService: AdminSettingsService,
    private readonly campaignsService: CampaignsService,
    private readonly reviewsService: ReviewsService,
  ) {}

  @Get('navigation')
  @ApiOperation({ summary: 'Public storefront navigation menu for tenant' })
  async getNavigation(@GetTenant() tenant: TenantContext) {
    return this.navigationService.getNavigation(tenant.id);
  }

  @Get('features')
  @ApiOperation({ summary: 'Enabled platform features for the current tenant storefront' })
  async getFeatures(@GetTenant() _tenant: TenantContext) {
    const store = tenantLocalStorage.getStore();
    return {
      enabledFeatures: store?.enabledFeatureSlugs ?? [],
    };
  }

  @Get('settings')
  @ApiOperation({ summary: 'Public storefront tenant settings (currency)' })
  async getSettings(@GetTenant() tenant: TenantContext) {
    return this.settingsService.getStorefrontSettings(tenant.id);
  }

  @Get('campaigns')
  @UseGuards(FeatureGuard)
  @RequireFeature('campaigns')
  @ApiOperation({ summary: 'Active storefront campaigns for tenant' })
  async getActiveCampaigns(
    @Query() query: CampaignListQueryDto,
    @ParsedQueryParam() parsedQuery: ParsedQuery,
    @GetTenant() _tenant: TenantContext,
  ) {
    return this.campaignsService.findActiveForStorefront(query, parsedQuery);
  }

  @Get('campaigns/:slug')
  @UseGuards(FeatureGuard)
  @RequireFeature('campaigns')
  @ApiOperation({ summary: 'Active campaign detail by slug' })
  @ApiParam({ name: 'slug', type: String })
  async getCampaignBySlug(
    @Param('slug') slug: string,
    @GetTenant() _tenant: TenantContext,
  ) {
    return this.campaignsService.findActiveBySlug(slug);
  }

  @Get('campaigns/:slug/products/facets')
  @UseGuards(FeatureGuard)
  @RequireFeature('campaigns')
  @ApiOperation({
    summary: 'Distinct category and brand IDs for campaign products matching filters',
  })
  @ApiParam({ name: 'slug', type: String })
  async getCampaignProductFacets(
    @Param('slug') slug: string,
    @Query() query: ProductListQueryDto,
    @ParsedQueryParam() parsedQuery: ParsedQuery,
    @GetTenant() _tenant: TenantContext,
  ) {
    return {
      data: await this.campaignsService.findFacetsForCampaignSlug(slug, query, parsedQuery),
    };
  }

  @Get('campaigns/:slug/products')
  @UseGuards(FeatureGuard)
  @RequireFeature('campaigns')
  @ApiOperation({ summary: 'Products eligible for an active campaign' })
  @ApiParam({ name: 'slug', type: String })
  async getCampaignProducts(
    @Param('slug') slug: string,
    @Query() query: ProductListQueryDto,
    @ParsedQueryParam() parsedQuery: ParsedQuery,
    @GetTenant() _tenant: TenantContext,
  ) {
    return this.campaignsService.findProductsForCampaignSlug(slug, query, parsedQuery);
  }

  @Get('reviews')
  @ApiOperation({ summary: 'Approved public reviews for storefront testimonials' })
  async getStorefrontReviews(
    @Query() query: ReviewQueryDto,
    @GetTenant() _tenant: TenantContext,
  ) {
    return this.reviewsService.getStorefrontReviews(query);
  }
}
