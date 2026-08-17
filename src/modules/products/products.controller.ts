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
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiHeader,
  ApiParam,
  ApiResponse,
} from '@nestjs/swagger';
import { ProductsService } from './products.service';
import { CreateProductDto } from './dto/create-product.dto';
import { UpdateProductDto } from './dto/update-product.dto';
import { ProductListQueryDto } from './dto/product-list-query.dto';
import { ParsedQueryParam } from '@Common/decorators/parsed-query.decorator';
import { ParsedQuery } from '@Common/query/parsed-query.types';
import { BulkCreateProductsDto } from './dto/bulk-create-products.dto';
import { GetTenant } from '@Decorators/context.decorator';
import { TenantContext } from '@Common/interfaces/request-context.interface';
import { TenantAdminAuth } from '@Common/decorators/tenant-admin-auth.decorator';

@ApiTags('Products')
@ApiHeader({ name: 'X-Tenant-Domain', description: 'Tenant domain', required: true })
@Controller('products')
export class ProductsController {
  constructor(private readonly productsService: ProductsService) {}

  @Get()
  @ApiOperation({ summary: 'List products for tenant' })
  async findAll(
    @Query() query: ProductListQueryDto,
    @ParsedQueryParam() parsedQuery: ParsedQuery,
    @GetTenant() _tenant: TenantContext,
  ) {
    return this.productsService.findAll(query, parsedQuery);
  }

  @Get('facets')
  @ApiOperation({
    summary: 'Distinct category and brand IDs for the current product filter set',
  })
  async findFacets(
    @Query() query: ProductListQueryDto,
    @ParsedQueryParam() parsedQuery: ParsedQuery,
    @GetTenant() _tenant: TenantContext,
  ) {
    return { data: await this.productsService.findFacets(query, parsedQuery) };
  }

  @Post('bulk')
  @TenantAdminAuth()
  @ApiOperation({ summary: 'Bulk create products' })
  async bulkCreate(@Body() dto: BulkCreateProductsDto, @GetTenant() _tenant: TenantContext) {
    return this.productsService.bulkCreate(dto.products);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get product with variants, images, and attributes' })
  @ApiParam({ name: 'id', type: Number })
  async findOne(@Param('id', ParseIntPipe) id: number, @GetTenant() _tenant: TenantContext) {
    return this.productsService.findOne(id);
  }

  @Post()
  @TenantAdminAuth()
  @ApiOperation({ summary: 'Create product with nested variants' })
  @ApiResponse({ status: 201 })
  async create(@Body() dto: CreateProductDto, @GetTenant() _tenant: TenantContext) {
    return this.productsService.create(dto);
  }

  @Put(':id')
  @TenantAdminAuth()
  @ApiOperation({ summary: 'Update product (full replace of nested collections when provided)' })
  async update(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateProductDto,
    @GetTenant() _tenant: TenantContext,
  ) {
    return this.productsService.update(id, dto);
  }

  @Delete(':id')
  @TenantAdminAuth()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Archive product' })
  async remove(@Param('id', ParseIntPipe) id: number, @GetTenant() _tenant: TenantContext) {
    return this.productsService.archive(id);
  }

  @Post(':id/restore')
  @TenantAdminAuth()
  @ApiOperation({ summary: 'Restore archived product' })
  @ApiParam({ name: 'id', type: Number })
  async restore(@Param('id', ParseIntPipe) id: number, @GetTenant() _tenant: TenantContext) {
    return this.productsService.restore(id);
  }
}
