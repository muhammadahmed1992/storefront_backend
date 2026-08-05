import { Body, Controller, HttpCode, HttpStatus, Post } from '@nestjs/common';
import { ApiHeader, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { TenantAdminAuth } from '@Common/decorators/tenant-admin-auth.decorator';
import { GetTenant } from '@Decorators/context.decorator';
import { TenantContext } from '@Common/interfaces/request-context.interface';
import { CatalogProductGeneratorService } from './services/catalog-product-generator.service';
import {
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
}
