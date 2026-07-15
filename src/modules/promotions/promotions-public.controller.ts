import { Controller, Post, Body } from '@nestjs/common';
import { ApiHeader, ApiOperation, ApiTags } from '@nestjs/swagger';
import { PromotionsService } from './promotions.service';
import { ValidatePromoDto, ValidatePromoResponseDto } from './dto/validate-promo.dto';

@ApiTags('Storefront')
@ApiHeader({ name: 'X-Tenant-Domain', description: 'Tenant domain', required: true })
@Controller('promotions')
export class PromotionsPublicController {
  constructor(private readonly promotionsService: PromotionsService) {}

  @Post('validate')
  @ApiOperation({ summary: 'Validate a promo code for checkout' })
  async validate(@Body() dto: ValidatePromoDto): Promise<ValidatePromoResponseDto> {
    return this.promotionsService.validateForCheckout(dto.code, dto.subtotal);
  }
}
