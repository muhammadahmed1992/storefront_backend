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
import { PromotionsService } from './promotions.service';
import { JwtAuthGuard } from '@Common/guards/jwt-auth.guard';
import { FeatureGuard } from '@Common/guards/feature.guard';
import { TenantAdminAuth } from '@Common/decorators/tenant-admin-auth.decorator';
import { RequireFeature } from '@Common/decorators/require-feature.decorator';
import { CreatePromoCodeDto, UpdatePromoCodeDto, PromoCodeResponseDto } from './dto/promo-code.dto';

@ApiTags('Promotions & Promo Codes')
@ApiBearerAuth()
@Controller('promotions')
@UseGuards(JwtAuthGuard, FeatureGuard)
@TenantAdminAuth()
@RequireFeature('promotions')
export class PromotionsController {
  constructor(private readonly promotionsService: PromotionsService) {}

  @Get()
  @ApiOperation({ summary: 'Get all promo codes for tenant' })
  @ApiResponse({ status: 200, description: 'List of promo codes', type: [PromoCodeResponseDto] })
  async findAll() {
    return this.promotionsService.findAll();
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get promo code by ID' })
  @ApiResponse({ status: 200, description: 'Promo code details', type: PromoCodeResponseDto })
  async findById(@Param('id', ParseIntPipe) id: number) {
    return this.promotionsService.findById(id);
  }

  @Post()
  @ApiOperation({ summary: 'Create new promo code' })
  @ApiResponse({ status: 201, description: 'Promo code created successfully', type: PromoCodeResponseDto })
  async create(@Body() dto: CreatePromoCodeDto) {
    return this.promotionsService.create(dto);
  }

  @Put(':id')
  @ApiOperation({ summary: 'Update promo code' })
  @ApiResponse({ status: 200, description: 'Promo code updated successfully', type: PromoCodeResponseDto })
  async update(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdatePromoCodeDto,
  ) {
    return this.promotionsService.update(id, dto);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Delete promo code' })
  @ApiResponse({ status: 204, description: 'Promo code deleted successfully' })
  async delete(@Param('id', ParseIntPipe) id: number) {
    await this.promotionsService.delete(id);
  }
}
