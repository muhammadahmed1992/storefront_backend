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
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth, ApiHeader } from '@nestjs/swagger';
import { PromotionsService } from './promotions.service';
import { JwtAuthGuard } from '@Common/guards/jwt-auth.guard';
import { FeatureGuard } from '@Common/guards/feature.guard';
import { TenantAdminAuth } from '@Common/decorators/tenant-admin-auth.decorator';
import { RequireFeature } from '@Common/decorators/require-feature.decorator';
import { CreatePromoCodeDto, UpdatePromoCodeDto, PromoCodeResponseDto } from './dto/promo-code.dto';
import { PromoListQueryDto } from './dto/promo-list-query.dto';
import { ValidatePromoDto, ValidatePromoResponseDto } from './dto/validate-promo.dto';
import { ParsedQueryParam } from '@Common/decorators/parsed-query.decorator';
import { ParsedQuery } from '@Common/query/parsed-query.types';

@ApiTags('Promotions & Promo Codes')
@ApiHeader({ name: 'X-Tenant-Domain', description: 'Tenant domain', required: true })
@Controller('promotions')
export class PromotionsController {
  constructor(private readonly promotionsService: PromotionsService) {}

  @Post('validate')
  @ApiOperation({ summary: 'Validate a promo code for checkout (public)' })
  @ApiResponse({ status: 200, description: 'Promo validation result', type: ValidatePromoResponseDto })
  async validate(@Body() dto: ValidatePromoDto): Promise<ValidatePromoResponseDto> {
    return this.promotionsService.validateForCheckout(dto.code, dto.subtotal);
  }

  @Get()
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, FeatureGuard)
  @TenantAdminAuth()
  @RequireFeature('promotions')
  @ApiOperation({ summary: 'Get all promo codes for tenant' })
  @ApiResponse({ status: 200, description: 'List of promo codes', type: [PromoCodeResponseDto] })
  async findAll(
    @Query() query: PromoListQueryDto,
    @ParsedQueryParam() parsedQuery: ParsedQuery,
  ) {
    return this.promotionsService.findAll(query, parsedQuery);
  }

  @Get(':id')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, FeatureGuard)
  @TenantAdminAuth()
  @RequireFeature('promotions')
  @ApiOperation({ summary: 'Get promo code by ID' })
  @ApiResponse({ status: 200, description: 'Promo code details', type: PromoCodeResponseDto })
  async findById(@Param('id', ParseIntPipe) id: number) {
    return this.promotionsService.findById(id);
  }

  @Post()
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, FeatureGuard)
  @TenantAdminAuth()
  @RequireFeature('promotions')
  @ApiOperation({ summary: 'Create new promo code' })
  @ApiResponse({ status: 201, description: 'Promo code created successfully', type: PromoCodeResponseDto })
  async create(@Body() dto: CreatePromoCodeDto) {
    return this.promotionsService.create(dto);
  }

  @Put(':id')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, FeatureGuard)
  @TenantAdminAuth()
  @RequireFeature('promotions')
  @ApiOperation({ summary: 'Update promo code' })
  @ApiResponse({ status: 200, description: 'Promo code updated successfully', type: PromoCodeResponseDto })
  async update(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdatePromoCodeDto,
  ) {
    return this.promotionsService.update(id, dto);
  }

  @Delete(':id')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, FeatureGuard)
  @TenantAdminAuth()
  @RequireFeature('promotions')
  @ApiOperation({ summary: 'Archive promo code' })
  @ApiResponse({ status: 200, description: 'Promo code archived successfully', type: PromoCodeResponseDto })
  async delete(@Param('id', ParseIntPipe) id: number) {
    return this.promotionsService.archive(id);
  }

  @Post(':id/restore')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, FeatureGuard)
  @TenantAdminAuth()
  @RequireFeature('promotions')
  @ApiOperation({ summary: 'Restore archived promo code' })
  @ApiResponse({ status: 200, description: 'Promo code restored successfully', type: PromoCodeResponseDto })
  async restore(@Param('id', ParseIntPipe) id: number) {
    return this.promotionsService.restore(id);
  }
}
