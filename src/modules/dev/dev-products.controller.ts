import { Body, Controller, HttpCode, HttpStatus, Post } from '@nestjs/common';
import { ApiHeader, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { TenantAdminAuth } from '@Common/decorators/tenant-admin-auth.decorator';
import { GetTenant } from '@Decorators/context.decorator';
import { TenantContext } from '@Common/interfaces/request-context.interface';
import { CatalogProductGeneratorService } from './services/catalog-product-generator.service';
import {
  ClearGeneratedProductsDto,
  ClearGeneratedProductsResponseDto,
  GenerateProductsDto,
  GenerateProductsResponseDto,
} from './dto/generate-products.dto';

@ApiTags('Dev')
@ApiHeader({ name: 'X-Tenant-Domain', description: 'Tenant domain', required: true })
@Controller('dev/products')
export class DevProductsController {
  constructor(private readonly generatorService: CatalogProductGeneratorService) {}

  @Post('generate')
  @TenantAdminAuth()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Generate realistic products from the Pharmaceris catalog (development only)',
  })
  @ApiResponse({ status: 200, type: GenerateProductsResponseDto })
  async generate(
    @Body() dto: GenerateProductsDto,
    @GetTenant() _tenant: TenantContext,
  ): Promise<GenerateProductsResponseDto> {
    const result = await this.generatorService.generate(dto.vendorId, dto.count);
    return {
      requested: result.requested,
      created: result.created,
      variantsCreated: result.variantsCreated,
    };
  }

  @Post('clear')
  @TenantAdminAuth()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Remove all catalog-generated products for a brand (development only)',
  })
  @ApiResponse({ status: 200, type: ClearGeneratedProductsResponseDto })
  async clear(
    @Body() dto: ClearGeneratedProductsDto,
    @GetTenant() _tenant: TenantContext,
  ): Promise<ClearGeneratedProductsResponseDto> {
    return this.generatorService.clearGenerated(dto.vendorId);
  }
}
