import { Controller, Get, Query } from '@nestjs/common';
import { ApiHeader, ApiOperation, ApiTags } from '@nestjs/swagger';
import { GetTenant } from '@Decorators/context.decorator';
import { TenantContext } from '@Common/interfaces/request-context.interface';
import { AdminNavigationService } from '../admin/admin-navigation.service';
import { CampaignsService } from '../campaigns/campaigns.service';
import { CampaignListQueryDto } from '../campaigns/dto/campaign-list-query.dto';

@ApiTags('Storefront')
@ApiHeader({ name: 'X-Tenant-Domain', description: 'Tenant domain', required: true })
@Controller('storefront')
export class StorefrontController {
  constructor(
    private readonly navigationService: AdminNavigationService,
    private readonly campaignsService: CampaignsService,
  ) {}

  @Get('navigation')
  @ApiOperation({ summary: 'Public storefront navigation menu for tenant' })
  async getNavigation(@GetTenant() tenant: TenantContext) {
    return this.navigationService.getNavigation(tenant.id);
  }

  @Get('campaigns')
  @ApiOperation({ summary: 'Active storefront campaigns for tenant' })
  async getActiveCampaigns(
    @Query() query: CampaignListQueryDto,
    @GetTenant() _tenant: TenantContext,
  ) {
    return this.campaignsService.findActiveForStorefront(query);
  }
}
