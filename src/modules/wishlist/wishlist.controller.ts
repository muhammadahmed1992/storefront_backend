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
  ToggleWishlistDto,
  WishlistQueryDto,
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
  @ApiOperation({ summary: 'Get user wishlist (paginated, active products only)' })
  async getWishlist(
    @Request() req: any,
    @Query() query: WishlistQueryDto,
    @GetTenant() _tenant: TenantContext,
  ) {
    return this.wishlistService.getWishlist(req.user.id, query.page, query.limit);
  }

  @Get('count')
  @ApiOperation({ summary: 'Get wishlist item count (active products only)' })
  async getCount(@Request() req: any, @GetTenant() _tenant: TenantContext) {
    return this.wishlistService.getCount(req.user.id);
  }

  @Get('check/:productId')
  @ApiOperation({ summary: 'Check if product is in wishlist' })
  async checkWishlist(
    @Request() req: any,
    @Param('productId', ParseIntPipe) productId: number,
    @GetTenant() _tenant: TenantContext,
  ) {
    const inWishlist = await this.wishlistService.isInWishlist(req.user.id, productId);
    return { inWishlist };
  }

  @Get('product-ids')
  @ApiOperation({ summary: 'Get product IDs in wishlist (active products only)' })
  async getProductIds(@Request() req: any, @GetTenant() _tenant: TenantContext) {
    const productIds = await this.wishlistService.getWishlistProductIds(req.user.id);
    return { productIds };
  }

  @Post()
  @ApiOperation({ summary: 'Add product to wishlist' })
  @ApiResponse({ status: 201, description: 'Added to wishlist' })
  @ApiResponse({ status: 409, description: 'Already in wishlist' })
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

  @Delete(':productId')
  @ApiOperation({ summary: 'Remove product from wishlist' })
  @HttpCode(HttpStatus.OK)
  async removeFromWishlist(
    @Request() req: any,
    @Param('productId', ParseIntPipe) productId: number,
    @GetTenant() _tenant: TenantContext,
  ) {
    return this.wishlistService.removeFromWishlist(req.user.id, productId);
  }
}
