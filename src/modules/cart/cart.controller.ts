import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  ParseIntPipe,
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
} from '@nestjs/swagger';
import { CartService } from './cart.service';
import { AddCartItemDto, UpdateCartItemDto } from './dto/cart.dto';
import { JwtAuthGuard } from '@Common/guards/jwt-auth.guard';
import { GetTenant } from '@Decorators/context.decorator';
import { TenantContext } from '@Common/interfaces/request-context.interface';

@ApiTags('Cart')
@ApiHeader({ name: 'X-Tenant-Domain', description: 'Tenant domain', required: true })
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('cart')
export class CartController {
  constructor(private readonly cartService: CartService) {}

  @Get()
  @ApiOperation({ summary: 'Get the authenticated user cart' })
  async getCart(@Request() req: any, @GetTenant() _tenant: TenantContext) {
    return this.cartService.getCart(req.user.id);
  }

  @Post('items')
  @ApiOperation({ summary: 'Add or merge a cart item' })
  async addItem(
    @Request() req: any,
    @Body() dto: AddCartItemDto,
    @GetTenant() _tenant: TenantContext,
  ) {
    return this.cartService.addItem(
      req.user.id,
      dto.productId,
      dto.quantity,
      dto.variantId,
    );
  }

  @Patch('items/:id')
  @ApiOperation({ summary: 'Update cart item quantity' })
  async updateItem(
    @Request() req: any,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateCartItemDto,
    @GetTenant() _tenant: TenantContext,
  ) {
    return this.cartService.updateItemQuantity(req.user.id, id, dto.quantity);
  }

  @Delete('items/:id')
  @ApiOperation({ summary: 'Remove a cart item' })
  @HttpCode(HttpStatus.OK)
  async removeItem(
    @Request() req: any,
    @Param('id', ParseIntPipe) id: number,
    @GetTenant() _tenant: TenantContext,
  ) {
    return this.cartService.removeItem(req.user.id, id);
  }

  @Delete()
  @ApiOperation({ summary: 'Clear the authenticated user cart' })
  @HttpCode(HttpStatus.OK)
  async clearCart(@Request() req: any, @GetTenant() _tenant: TenantContext) {
    return this.cartService.clearCart(req.user.id);
  }
}
