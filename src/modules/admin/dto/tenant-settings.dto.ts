import { IsIn, IsNotEmpty, IsString } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';
import { SUPPORTED_CURRENCY_CODES } from '@Common/constants/currency.constants';

export class UpdateTenantSettingsDto {
  @ApiProperty({ example: 'USD', enum: SUPPORTED_CURRENCY_CODES })
  @IsString()
  @IsNotEmpty()
  @IsIn(SUPPORTED_CURRENCY_CODES)
  currencyCode: string;
}

export class TenantSettingsResponseDto {
  @ApiProperty({ example: 'PKR' })
  currencyCode: string;

  @ApiProperty({ example: true })
  currencyEditable: boolean;
}
