import {
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Body,
  Param,
  Query,
  ParseIntPipe,
  UseGuards,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth } from '@nestjs/swagger';
import { AdminService } from './admin.service';
import { JwtAuthGuard } from '@Common/guards/jwt-auth.guard';
import { RolesGuard } from '@Common/guards/roles.guard';
import { Roles } from '@Common/decorators/roles.decorator';
import {
  CreateTenantDto,
  UpdateTenantDto,
  TenantResponseDto,
  TenantListQueryDto,
} from './dto/tenant.dto';
import {
  CreateFeatureDto,
  UpdateFeatureDto,
  FeatureResponseDto,
  UpdateTenantFeaturesDto,
} from './dto/feature.dto';

@ApiTags('Admin - Super Admin Operations')
@ApiBearerAuth()
@Controller('admin')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('super_admin')
export class AdminController {
  constructor(private readonly adminService: AdminService) {}

  // ==================== TENANT MANAGEMENT ====================

  @Get('tenants')
  @ApiOperation({ summary: 'Get tenants by lifecycle status (Super Admin only)' })
  @ApiResponse({ status: 200, description: 'List of tenants', type: [TenantResponseDto] })
  async getAllTenants(@Query() query: TenantListQueryDto) {
    return this.adminService.getAllTenants(query.status);
  }

  @Get('tenants/:id')
  @ApiOperation({ summary: 'Get tenant by ID (Super Admin only)' })
  @ApiResponse({ status: 200, description: 'Tenant details', type: TenantResponseDto })
  async getTenantById(@Param('id', ParseIntPipe) id: number) {
    return this.adminService.getTenantById(id);
  }

  @Post('tenants')
  @ApiOperation({ summary: 'Create new tenant (Super Admin only)' })
  @ApiResponse({ status: 201, description: 'Tenant created successfully', type: TenantResponseDto })
  async createTenant(@Body() dto: CreateTenantDto) {
    return this.adminService.createTenant(dto);
  }

  @Put('tenants/:id')
  @ApiOperation({ summary: 'Update tenant (Super Admin only)' })
  @ApiResponse({ status: 200, description: 'Tenant updated successfully', type: TenantResponseDto })
  async updateTenant(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateTenantDto,
  ) {
    return this.adminService.updateTenant(id, dto);
  }

  @Delete('tenants/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Archive tenant (soft delete, Super Admin only)' })
  @ApiResponse({ status: 204, description: 'Tenant archived successfully' })
  async deleteTenant(@Param('id', ParseIntPipe) id: number) {
    await this.adminService.deleteTenant(id);
  }

  @Post('tenants/:id/restore')
  @ApiOperation({ summary: 'Restore archived tenant (Super Admin only)' })
  @ApiResponse({ status: 200, description: 'Tenant restored successfully', type: TenantResponseDto })
  async restoreTenant(@Param('id', ParseIntPipe) id: number) {
    return this.adminService.restoreTenant(id);
  }

  // ==================== PLATFORM FEATURES MANAGEMENT ====================

  @Get('features')
  @ApiOperation({ summary: 'Get all platform features (Super Admin only)' })
  @ApiResponse({ status: 200, description: 'List of all features', type: [FeatureResponseDto] })
  async getAllFeatures() {
    return this.adminService.getAllFeatures();
  }

  @Get('features/:id')
  @ApiOperation({ summary: 'Get feature by ID (Super Admin only)' })
  @ApiResponse({ status: 200, description: 'Feature details', type: FeatureResponseDto })
  async getFeatureById(@Param('id', ParseIntPipe) id: number) {
    return this.adminService.getFeatureById(id);
  }

  @Post('features')
  @ApiOperation({ summary: 'Create new platform feature (Super Admin only)' })
  @ApiResponse({ status: 201, description: 'Feature created successfully', type: FeatureResponseDto })
  async createFeature(@Body() dto: CreateFeatureDto) {
    return this.adminService.createFeature(dto);
  }

  @Put('features/:id')
  @ApiOperation({ summary: 'Update platform feature (Super Admin only)' })
  @ApiResponse({ status: 200, description: 'Feature updated successfully', type: FeatureResponseDto })
  async updateFeature(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateFeatureDto,
  ) {
    return this.adminService.updateFeature(id, dto);
  }

  @Delete('features/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Delete platform feature (Super Admin only)' })
  @ApiResponse({ status: 204, description: 'Feature deleted successfully' })
  async deleteFeature(@Param('id', ParseIntPipe) id: number) {
    await this.adminService.deleteFeature(id);
  }

  // ==================== TENANT FEATURES MANAGEMENT ====================

  @Get('tenants/:id/features')
  @ApiOperation({ summary: 'Get tenant enabled features (Super Admin only)' })
  @ApiResponse({ status: 200, description: 'List of tenant features' })
  async getTenantFeatures(@Param('id', ParseIntPipe) id: number) {
    return this.adminService.getTenantFeatures(id);
  }

  @Put('tenants/:id/features')
  @ApiOperation({ summary: 'Update tenant features (Super Admin only)' })
  @ApiResponse({ status: 200, description: 'Tenant features updated successfully' })
  async updateTenantFeatures(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateTenantFeaturesDto,
  ) {
    return this.adminService.updateTenantFeatures(id, dto);
  }
}
