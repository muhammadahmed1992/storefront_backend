import {
  Controller,
  Get,
  Post,
  Patch,
  Body,
  Param,
  Query,
  ParseIntPipe,
  UseGuards,
  Request,
} from '@nestjs/common';
import { ApiBearerAuth, ApiHeader, ApiOperation, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '@Common/guards/jwt-auth.guard';
import { OrdersService } from './orders.service';
import { CreateOrderDto, UpdateOrderStatusDto, PreviewCheckoutDto } from './dto/create-order.dto';
import { OrderListQueryDto } from './dto/order-list-query.dto';
import { ParsedQueryParam } from '@Common/decorators/parsed-query.decorator';
import { ParsedQuery } from '@Common/query/parsed-query.types';
import { TenantAdminAuth } from '@Common/decorators/tenant-admin-auth.decorator';

@ApiTags('Orders')
@ApiHeader({ name: 'X-Tenant-Domain', description: 'Tenant domain', required: true })
@Controller('orders')
export class OrdersController {
  constructor(private readonly ordersService: OrdersService) {}

  @Post('preview')
  @ApiOperation({ summary: 'Preview checkout totals (server-calculated)' })
  async previewCheckout(@Body() dto: PreviewCheckoutDto) {
    return this.ordersService.previewCheckout(dto);
  }

  @Post()
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Create a cash-on-delivery order (authenticated customers only)' })
  async create(@Request() req: { user: { id: number } }, @Body() dto: CreateOrderDto) {
    return this.ordersService.create(dto, req.user.id);
  }

  @Get('mine')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'List the authenticated customer orders' })
  async listMine(
    @Request() req: { user: { id: number } },
    @Query('page') page?: string,
    @Query('pageSize') pageSize?: string,
  ) {
    return this.ordersService.findAllForUser(
      req.user.id,
      Number(page) || 1,
      Number(pageSize) || 20,
    );
  }

  @Get('mine/:orderNumber')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get the authenticated customer order by order number' })
  async findMineByNumber(
    @Request() req: { user: { id: number } },
    @Param('orderNumber') orderNumber: string,
  ) {
    return this.ordersService.findByOrderNumberForUser(orderNumber, req.user.id);
  }

  @Get()
  @TenantAdminAuth()
  @ApiOperation({ summary: 'List tenant orders (admin)' })
  async findAll(
    @Query() query: OrderListQueryDto,
    @ParsedQueryParam() parsedQuery: ParsedQuery,
  ) {
    return this.ordersService.findAll(query, parsedQuery);
  }

  @Get('stats')
  @TenantAdminAuth()
  @ApiOperation({ summary: 'Derived financial stats from completed orders (admin)' })
  async getFinancialStats() {
    return this.ordersService.getFinancialStats();
  }

  @Get(':id')
  @TenantAdminAuth()
  @ApiOperation({ summary: 'Get order by ID (admin)' })
  async findById(@Param('id', ParseIntPipe) id: number) {
    return this.ordersService.findById(id);
  }

  @Patch(':id/status')
  @TenantAdminAuth()
  @ApiOperation({ summary: 'Update order fulfillment status (admin)' })
  async updateStatus(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateOrderStatusDto,
  ) {
    return this.ordersService.updateStatus(id, dto.statusId);
  }
}
