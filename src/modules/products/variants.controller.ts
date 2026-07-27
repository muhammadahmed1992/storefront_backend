import {
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Body,
  Param,
  ParseIntPipe,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiHeader } from '@nestjs/swagger';
import { VariantsService } from './variants.service';
import { CreateVariantDto } from './dto/create-variant.dto';
import { UpdateVariantDto } from './dto/update-variant.dto';
import { GetTenant } from '@Decorators/context.decorator';
import { TenantContext } from '@Common/interfaces/request-context.interface';
import { TenantAdminAuth } from '@Common/decorators/tenant-admin-auth.decorator';

@ApiTags('Products')
@ApiHeader({ name: 'X-Tenant-Domain', description: 'Tenant domain', required: true })
@Controller('products/:productId/variants')
export class VariantsController {
  constructor(private readonly variantsService: VariantsService) {}

  @Get()
  @ApiOperation({ summary: 'List variants for a product' })
  async findByProduct(
    @Param('productId', ParseIntPipe) productId: number,
    @GetTenant() _tenant: TenantContext,
  ) {
    return this.variantsService.findByProduct(productId);
  }

  @Get(':variantId')
  @ApiOperation({ summary: 'Get single variant' })
  async findOne(
    @Param('productId', ParseIntPipe) productId: number,
    @Param('variantId', ParseIntPipe) variantId: number,
    @GetTenant() _tenant: TenantContext,
  ) {
    return this.variantsService.findOne(productId, variantId);
  }

  @Post()
  @TenantAdminAuth()
  @ApiOperation({ summary: 'Create variant on product' })
  async create(
    @Param('productId', ParseIntPipe) productId: number,
    @Body() dto: CreateVariantDto,
    @GetTenant() _tenant: TenantContext,
  ) {
    return this.variantsService.create(productId, dto);
  }

  @Put(':variantId')
  @TenantAdminAuth()
  @ApiOperation({ summary: 'Update variant' })
  async update(
    @Param('productId', ParseIntPipe) productId: number,
    @Param('variantId', ParseIntPipe) variantId: number,
    @Body() dto: UpdateVariantDto,
    @GetTenant() _tenant: TenantContext,
  ) {
    return this.variantsService.update(productId, variantId, dto);
  }

  @Delete(':variantId')
  @TenantAdminAuth()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Delete variant' })
  async remove(
    @Param('productId', ParseIntPipe) productId: number,
    @Param('variantId', ParseIntPipe) variantId: number,
    @GetTenant() _tenant: TenantContext,
  ) {
    return this.variantsService.remove(productId, variantId);
  }
}
