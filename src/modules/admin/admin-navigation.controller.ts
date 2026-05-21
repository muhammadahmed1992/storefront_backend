import {
  Controller,
  Get,
  Put,
  Patch,
  Body,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiHeader } from '@nestjs/swagger';
import { AdminNavigationService } from './admin-navigation.service';
import { GetTenant } from '@Decorators/context.decorator';
import { TenantContext } from '@Common/interfaces/request-context.interface';
import { IsArray } from 'class-validator';

class SaveNavigationDto {
  @IsArray()
  items: unknown[];
}

@ApiTags('Admin - Tenant Navigation')
@ApiHeader({
  name: 'X-Tenant-ID',
  description: 'Tenant identifier',
  required: true,
})
@Controller('admin')
export class AdminNavigationController {
  constructor(private readonly navigationService: AdminNavigationService) {}

  @Get('navigation')
  @ApiOperation({ summary: 'Get storefront navigation menu config' })
  async getNavigation(@GetTenant() tenant: TenantContext) {
    return this.navigationService.getNavigation(tenant.id);
  }

  @Put('navigation')
  @ApiOperation({ summary: 'Replace storefront navigation menu config' })
  async putNavigation(
    @GetTenant() tenant: TenantContext,
    @Body() dto: SaveNavigationDto,
  ) {
    return this.navigationService.saveNavigation(tenant.id, dto.items);
  }

  @Patch('navigation')
  @ApiOperation({ summary: 'Replace storefront navigation menu config (PATCH)' })
  async patchNavigation(
    @GetTenant() tenant: TenantContext,
    @Body() dto: SaveNavigationDto,
  ) {
    return this.navigationService.saveNavigation(tenant.id, dto.items);
  }
}
