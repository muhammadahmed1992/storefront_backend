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
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth } from '@nestjs/swagger';
import { CampaignsService } from './campaigns.service';
import { JwtAuthGuard } from '@Common/guards/jwt-auth.guard';
import { FeatureGuard } from '@Common/guards/feature.guard';
import { TenantAdminAuth } from '@Common/decorators/tenant-admin-auth.decorator';
import { RequireFeature } from '@Common/decorators/require-feature.decorator';
import { CreateCampaignDto, UpdateCampaignDto, CampaignResponseDto } from './dto/campaign.dto';
import { CampaignListQueryDto } from './dto/campaign-list-query.dto';
import { ParsedQueryParam } from '@Common/decorators/parsed-query.decorator';
import { ParsedQuery } from '@Common/query/parsed-query.types';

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
  async findAll(
    @Query() query: CampaignListQueryDto,
    @ParsedQueryParam() parsedQuery: ParsedQuery,
  ) {
    return this.campaignsService.findAll(query, parsedQuery);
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
  @ApiOperation({ summary: 'Archive campaign' })
  @ApiResponse({ status: 200, description: 'Campaign archived successfully', type: CampaignResponseDto })
  async delete(@Param('id', ParseIntPipe) id: number) {
    return this.campaignsService.archive(id);
  }

  @Post(':id/restore')
  @ApiOperation({ summary: 'Restore archived campaign' })
  @ApiResponse({ status: 200, description: 'Campaign restored successfully', type: CampaignResponseDto })
  async restore(@Param('id', ParseIntPipe) id: number) {
    return this.campaignsService.restore(id);
  }
}
