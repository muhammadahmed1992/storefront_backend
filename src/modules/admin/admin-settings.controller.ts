import { Controller, Get, Patch, Body } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiHeader, ApiBearerAuth } from '@nestjs/swagger';
import { AdminSettingsService } from './admin-settings.service';
import { GetTenant } from '@Decorators/context.decorator';
import { TenantContext } from '@Common/interfaces/request-context.interface';
import { TenantAdminAuth } from '@Common/decorators/tenant-admin-auth.decorator';
import {
  TenantSettingsResponseDto,
  UpdateTenantSettingsDto,
} from './dto/tenant-settings.dto';

@ApiTags('Admin - Tenant Settings')
@ApiBearerAuth('JWT-auth')
@ApiHeader({
  name: 'X-Tenant-ID',
  description: 'Tenant identifier',
  required: true,
})
@Controller('admin')
export class AdminSettingsController {
  constructor(private readonly settingsService: AdminSettingsService) {}

  @Get('settings')
  @TenantAdminAuth()
  @ApiOperation({ summary: 'Get tenant settings (currency, editability)' })
  async getSettings(@GetTenant() tenant: TenantContext): Promise<TenantSettingsResponseDto> {
    return this.settingsService.getSettings(tenant.id);
  }

  @Patch('settings')
  @TenantAdminAuth()
  @ApiOperation({ summary: 'Update tenant settings (currency when feature enabled)' })
  async patchSettings(
    @GetTenant() tenant: TenantContext,
    @Body() dto: UpdateTenantSettingsDto,
  ): Promise<TenantSettingsResponseDto> {
    return this.settingsService.updateSettings(tenant.id, dto);
  }
}
