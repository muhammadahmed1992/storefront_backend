import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsString,
  IsNotEmpty,
  IsBoolean,
  IsOptional,
  IsInt,
  IsIn,
  Min,
  Max,
  IsNumber,
} from 'class-validator';
import { ATTRIBUTE_DATA_TYPES } from '@Common/utils/attribute-validation.util';

export class CreateAttributeTypeDto {
  @ApiProperty({ example: 'Volume', description: 'Attribute type name' })
  @IsString()
  @IsNotEmpty()
  name: string;

  @ApiPropertyOptional({ example: 'volume', description: 'URL-safe slug; auto-generated from name if omitted' })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  slug?: string;

  @ApiProperty({ example: 'Product Volume', description: 'Display name for UI' })
  @IsString()
  @IsNotEmpty()
  display_name: string;

  @ApiProperty({
    example: 'text',
    description: 'Value storage type',
    enum: ATTRIBUTE_DATA_TYPES,
  })
  @IsString()
  @IsNotEmpty()
  @IsIn([...ATTRIBUTE_DATA_TYPES])
  data_type: string;

  @ApiPropertyOptional({ example: 1, description: 'Category ID (null = global)' })
  @IsOptional()
  @IsInt()
  category_id?: number;

  @ApiPropertyOptional({ example: false, description: 'Whether a value is required on products' })
  @IsOptional()
  @IsBoolean()
  is_required?: boolean;

  @ApiPropertyOptional({
    example: false,
    description: 'When true, this attribute participates in variant matrix (Phase 2 products)',
  })
  @IsOptional()
  @IsBoolean()
  creates_variants?: boolean;

  @ApiPropertyOptional({ example: true })
  @IsOptional()
  @IsBoolean()
  is_searchable?: boolean;

  @ApiPropertyOptional({ example: true })
  @IsOptional()
  @IsBoolean()
  is_filterable?: boolean;

  @ApiPropertyOptional({ example: 1, description: 'For data_type text or textarea' })
  @IsOptional()
  @IsInt()
  @Min(0)
  min_length?: number;

  @ApiPropertyOptional({ example: 255, description: 'For data_type text or textarea' })
  @IsOptional()
  @IsInt()
  @Max(10000)
  max_length?: number;

  @ApiPropertyOptional({ example: 0, description: 'For data_type number' })
  @IsOptional()
  @IsNumber()
  min_value?: number;

  @ApiPropertyOptional({ example: 1000, description: 'For data_type number' })
  @IsOptional()
  @IsNumber()
  max_value?: number;
}
