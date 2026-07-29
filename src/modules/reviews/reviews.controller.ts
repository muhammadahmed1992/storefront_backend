import {
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Body,
  Param,
  ParseIntPipe,
  Query,
  HttpCode,
  HttpStatus,
  UseGuards,
  Request,
  Optional,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiHeader,
  ApiBearerAuth,
  ApiResponse,
  ApiParam,
} from '@nestjs/swagger';
import { ReviewsService } from './reviews.service';
import {
  CreateReviewDto,
  UpdateReviewDto,
  ReviewQueryDto,
  AdminReviewQueryDto,
  UpdateReviewStatusDto,
  BulkUpdateStatusDto,
  BulkReviewActionDto,
} from './dto/reviews.dto';
import { JwtAuthGuard } from '@Common/guards/jwt-auth.guard';
import { OptionalJwtAuthGuard } from '@Common/guards/optional-jwt-auth.guard';
import { GetTenant } from '@Decorators/context.decorator';
import { TenantContext } from '@Common/interfaces/request-context.interface';
import { TenantAdminAuth } from '@Common/decorators/tenant-admin-auth.decorator';

@ApiTags('Reviews')
@ApiHeader({ name: 'X-Tenant-Domain', description: 'Tenant domain', required: true })
@Controller('reviews')
export class ReviewsController {
  constructor(private readonly reviewsService: ReviewsService) {}

  // Public endpoints
  @Get('product/:productId')
  @ApiOperation({ summary: 'Get reviews for a product' })
  @ApiParam({ name: 'productId', type: Number })
  async getProductReviews(
    @Param('productId', ParseIntPipe) productId: number,
    @Query() query: ReviewQueryDto,
    @GetTenant() _tenant: TenantContext,
  ) {
    return this.reviewsService.getProductReviews(productId, query);
  }

  @Get('product/:productId/stats')
  @ApiOperation({ summary: 'Get review statistics for a product' })
  @ApiParam({ name: 'productId', type: Number })
  async getProductStats(
    @Param('productId', ParseIntPipe) productId: number,
    @GetTenant() _tenant: TenantContext,
  ) {
    return this.reviewsService.getProductStats(productId);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get a single review' })
  @ApiParam({ name: 'id', type: Number })
  async getReview(
    @Param('id', ParseIntPipe) id: number,
    @GetTenant() _tenant: TenantContext,
  ) {
    return this.reviewsService.getReviewById(id);
  }

  // Authenticated user endpoints
  @Get('user/product/:productId')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get current user review for a product' })
  @ApiParam({ name: 'productId', type: Number })
  async getUserReview(
    @Request() req: any,
    @Param('productId', ParseIntPipe) productId: number,
    @GetTenant() _tenant: TenantContext,
  ) {
    return this.reviewsService.getUserReviewForProduct(req.user.id, productId);
  }

  @Post()
  @UseGuards(OptionalJwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Create a review' })
  @ApiResponse({ status: 201, description: 'Review created' })
  async createReview(
    @Request() req: any,
    @Body() dto: CreateReviewDto,
    @GetTenant() _tenant: TenantContext,
  ) {
    const userId = req.user?.id ?? null;
    return this.reviewsService.createReview(userId, dto);
  }

  @Put(':id')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Update own review' })
  @ApiParam({ name: 'id', type: Number })
  async updateReview(
    @Request() req: any,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateReviewDto,
    @GetTenant() _tenant: TenantContext,
  ) {
    return this.reviewsService.updateReview(id, req.user.id, dto);
  }

  @Delete(':id')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Delete own review' })
  @ApiParam({ name: 'id', type: Number })
  @HttpCode(HttpStatus.OK)
  async deleteReview(
    @Request() req: any,
    @Param('id', ParseIntPipe) id: number,
    @GetTenant() _tenant: TenantContext,
  ) {
    return this.reviewsService.deleteReview(id, req.user.id);
  }

  @Post(':id/helpful')
  @ApiOperation({ summary: 'Mark review as helpful' })
  @ApiParam({ name: 'id', type: Number })
  @HttpCode(HttpStatus.OK)
  async markHelpful(
    @Param('id', ParseIntPipe) id: number,
    @GetTenant() _tenant: TenantContext,
  ) {
    return this.reviewsService.markHelpful(id);
  }

  // Admin endpoints
  @Get('admin/list')
  @TenantAdminAuth()
  @ApiOperation({ summary: 'Get all reviews for admin' })
  async getAdminReviews(
    @Query() query: AdminReviewQueryDto,
    @GetTenant() _tenant: TenantContext,
  ) {
    return this.reviewsService.getReviewsForAdmin(query);
  }

  @Put('admin/:id/status')
  @TenantAdminAuth()
  @ApiOperation({ summary: 'Update review status' })
  @ApiParam({ name: 'id', type: Number })
  async adminUpdateStatus(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateReviewStatusDto,
    @GetTenant() _tenant: TenantContext,
  ) {
    return this.reviewsService.adminUpdateStatus(id, dto.status);
  }

  @Put('admin/bulk/status')
  @TenantAdminAuth()
  @ApiOperation({ summary: 'Bulk update review status' })
  @HttpCode(HttpStatus.OK)
  async adminBulkUpdateStatus(
    @Body() dto: BulkUpdateStatusDto,
    @GetTenant() _tenant: TenantContext,
  ) {
    return this.reviewsService.adminBulkUpdateStatus(dto.ids, dto.status);
  }

  @Delete('admin/:id')
  @TenantAdminAuth()
  @ApiOperation({ summary: 'Admin delete review' })
  @ApiParam({ name: 'id', type: Number })
  @HttpCode(HttpStatus.OK)
  async adminDeleteReview(
    @Param('id', ParseIntPipe) id: number,
    @GetTenant() _tenant: TenantContext,
  ) {
    return this.reviewsService.adminDeleteReview(id);
  }

  @Delete('admin/bulk')
  @TenantAdminAuth()
  @ApiOperation({ summary: 'Bulk delete reviews' })
  @HttpCode(HttpStatus.OK)
  async adminBulkDelete(
    @Body() dto: BulkReviewActionDto,
    @GetTenant() _tenant: TenantContext,
  ) {
    return this.reviewsService.adminBulkDelete(dto.ids);
  }
}
