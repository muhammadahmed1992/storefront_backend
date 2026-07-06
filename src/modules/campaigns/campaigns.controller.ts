import {
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Body,
  Param,
  ParseIntPipe,
  UseGuards,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth } from '@nestjs/swagger';
import { CampaignsService } from './campaigns.service';
import { JwtAuthGuard } from '@Common/guards/jwt-auth.guard';
import { FeatureGuard } from '@Common/guards/feature.guard';
import { TenantAdminAuth } from '@Common/decorators/tenant-admin-auth.decorator';
import { RequireFeature } from '@Common/decorators/require-feature.decorator';
import { CreateCampaignDto, UpdateCampaignDto, CampaignResponseDto } from './dto/campaign.dto';

@ApiTags('Campaigns & Promotions')
@ApiBearerAuth()
@Controller('campaigns')
@UseGuards(JwtAuthGuard, FeatureGuard)
@TenantAdminAuth()
@RequireFeature('campaigns')
export class CampaignsController {
  constructor(private readonly campaignsService: CampaignsService) {}

  @Get()
  @ApiOperation({ summary: 'Get all campaigns for tenant' })
  @ApiResponse({ status: 200, description: 'List of campaigns', type: [CampaignResponseDto] })
  async findAll() {
    return this.campaignsService.findAll();
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get campaign by ID' })
  @ApiResponse({ status: 200, description: 'Campaign details', type: CampaignResponseDto })
  async findById(@Param('id', ParseIntPipe) id: number) {
    return this.campaignsService.findById(id);
  }

  @Post()
  @ApiOperation({ summary: 'Create new campaign' })
  @ApiResponse({ status: 201, description: 'Campaign created successfully', type: CampaignResponseDto })
  async create(@Body() dto: CreateCampaignDto) {
    return this.campaignsService.create(dto);
  }

  @Put(':id')
  @ApiOperation({ summary: 'Update campaign' })
  @ApiResponse({ status: 200, description: 'Campaign updated successfully', type: CampaignResponseDto })
  async update(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateCampaignDto,
  ) {
    return this.campaignsService.update(id, dto);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Delete campaign' })
  @ApiResponse({ status: 204, description: 'Campaign deleted successfully' })
  async delete(@Param('id', ParseIntPipe) id: number) {
    await this.campaignsService.delete(id);
  }
}
