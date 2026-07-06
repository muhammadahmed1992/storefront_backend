import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsArray,
  IsBoolean,
  IsInt,
  IsNumber,
  IsOptional,
  Min,
  Max,
  ValidateNested,
} from 'class-validator';
import { VariantAttributeDto } from './variant-attribute.dto';

export class CreateVariantDto {
  @ApiPropertyOptional({ description: 'Existing variant id on product update' })
  @IsOptional()
  @IsInt()
  @Min(1)
  id?: number;

  @ApiPropertyOptional({ description: 'Ignored on save — server generates SKU' })
  @IsOptional()
  sku?: string;

  @ApiProperty({ description: 'Customer selling price (maps to selling_price)' })
  @IsNumber()
  @Min(0)
  price: number;

  @ApiPropertyOptional({ description: 'Distributor / trade price' })
  @IsOptional()
  @IsNumber()
  @Min(0)
  tradePrice?: number;

  @ApiPropertyOptional({ description: 'Variant-level % off selling price (requires discounts feature)' })
  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(100)
  discountPercent?: number;

  @ApiProperty({ default: 0 })
  @IsInt()
  @Min(0)
  stockQuantity: number;

  @ApiProperty({ default: true })
  @IsBoolean()
  isActive: boolean;

  @ApiProperty({ type: [VariantAttributeDto], default: [] })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => VariantAttributeDto)
  attributes: VariantAttributeDto[];
}
