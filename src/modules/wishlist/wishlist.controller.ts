import {
  Controller,
  Get,
  Post,
  Delete,
  Body,
  Param,
  ParseIntPipe,
  Query,
  HttpCode,
  HttpStatus,
  UseGuards,
  Request,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiHeader,
  ApiBearerAuth,
  ApiResponse,
} from '@nestjs/swagger';
import { WishlistService } from './wishlist.service';
import {
  AddToWishlistDto,
  RemoveFromWishlistDto,
  ToggleWishlistDto,
  WishlistQueryDto,
  CheckWishlistDto,
} from './dto/wishlist.dto';
import { JwtAuthGuard } from '@Common/guards/jwt-auth.guard';
import { GetTenant } from '@Decorators/context.decorator';
import { TenantContext } from '@Common/interfaces/request-context.interface';

@ApiTags('Wishlist')
@ApiHeader({ name: 'X-Tenant-Domain', description: 'Tenant domain', required: true })
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('wishlist')
export class WishlistController {
  constructor(private readonly wishlistService: WishlistService) {}

  @Get()
  @ApiOperation({ summary: 'Get user wishlist' })
  async getWishlist(
    @Request() req: any,
    @Query() query: WishlistQueryDto,
    @GetTenant() _tenant: TenantContext,
  ) {
    return this.wishlistService.getWishlist(req.user.id, query.page, query.limit);
  }

  @Get('product-ids')
  @ApiOperation({ summary: 'Get list of product IDs in wishlist' })
  async getProductIds(@Request() req: any, @GetTenant() _tenant: TenantContext) {
    return this.wishlistService.getWishlistProductIds(req.user.id);
  }

  @Get('count')
  @ApiOperation({ summary: 'Get wishlist item count' })
  async getCount(@Request() req: any, @GetTenant() _tenant: TenantContext) {
    return this.wishlistService.getCount(req.user.id);
  }

  @Post('check')
  @ApiOperation({ summary: 'Check if product is in wishlist' })
  @HttpCode(HttpStatus.OK)
  async checkWishlist(
    @Request() req: any,
    @Body() dto: CheckWishlistDto,
    @GetTenant() _tenant: TenantContext,
  ) {
    const inWishlist = await this.wishlistService.isInWishlist(
      req.user.id,
      dto.productId,
      dto.variantId,
    );
    return { inWishlist };
  }

  @Post()
  @ApiOperation({ summary: 'Add product to wishlist' })
  @ApiResponse({ status: 201, description: 'Added to wishlist' })
  async addToWishlist(
    @Request() req: any,
    @Body() dto: AddToWishlistDto,
    @GetTenant() _tenant: TenantContext,
  ) {
    return this.wishlistService.addToWishlist(req.user.id, dto.productId, dto.variantId);
  }

  @Post('toggle')
  @ApiOperation({ summary: 'Toggle product in wishlist' })
  @HttpCode(HttpStatus.OK)
  async toggleWishlist(
    @Request() req: any,
    @Body() dto: ToggleWishlistDto,
    @GetTenant() _tenant: TenantContext,
  ) {
    return this.wishlistService.toggleWishlist(req.user.id, dto.productId, dto.variantId);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Remove item from wishlist by ID' })
  @HttpCode(HttpStatus.OK)
  async removeById(
    @Request() req: any,
    @Param('id', ParseIntPipe) id: number,
    @GetTenant() _tenant: TenantContext,
  ) {
    return this.wishlistService.removeById(req.user.id, id);
  }

  @Delete()
  @ApiOperation({ summary: 'Remove product from wishlist' })
  @HttpCode(HttpStatus.OK)
  async removeFromWishlist(
    @Request() req: any,
    @Body() dto: RemoveFromWishlistDto,
    @GetTenant() _tenant: TenantContext,
  ) {
    return this.wishlistService.removeFromWishlist(req.user.id, dto.productId, dto.variantId);
  }

  @Delete('clear/all')
  @ApiOperation({ summary: 'Clear entire wishlist' })
  @HttpCode(HttpStatus.OK)
  async clearWishlist(@Request() req: any, @GetTenant() _tenant: TenantContext) {
    return this.wishlistService.clearWishlist(req.user.id);
  }
}
