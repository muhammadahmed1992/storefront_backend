import {
  Controller,
  Get,
  Post,
  Patch,
  Body,
  Param,
  Query,
  ParseIntPipe,
} from '@nestjs/common';
import { ApiHeader, ApiOperation, ApiTags } from '@nestjs/swagger';
import { OrdersService } from './orders.service';
import { CreateOrderDto, UpdateOrderStatusDto, PreviewCheckoutDto } from './dto/create-order.dto';
import { ListQueryDto } from '@Common/query/list-query.dto';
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
  @ApiOperation({ summary: 'Create a cash-on-delivery order' })
  async create(@Body() dto: CreateOrderDto) {
    return this.ordersService.create(dto);
  }

  @Get()
  @TenantAdminAuth()
  @ApiOperation({ summary: 'List tenant orders (admin)' })
  async findAll(@Query() query: ListQueryDto) {
    return this.ordersService.findAll(query);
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
