import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsString, IsNotEmpty, IsBoolean, IsOptional, IsInt, IsIn, Min, Max } from 'class-validator';

export class CreateAttributeTypeDto {
  @ApiProperty({ example: 'Size', description: 'Attribute type name' })
  @IsString()
  @IsNotEmpty()
  name: string;

  @ApiProperty({ example: 'Size', description: 'Display name for UI' })
  @IsString()
  @IsNotEmpty()
  display_name: string;

  @ApiProperty({ 
    example: 'string', 
    description: 'Data type for attribute values',
    enum: ['string', 'number', 'boolean', 'text']
  })
  @IsString()
  @IsNotEmpty()
  @IsIn(['string', 'number', 'boolean', 'text'])
  data_type: string;

  @ApiPropertyOptional({ example: 1, description: 'Category ID this attribute belongs to' })
  @IsOptional()
  @IsInt()
  category_id?: number;

  @ApiPropertyOptional({ example: true, description: 'Whether attribute is searchable' })
  @IsOptional()
  @IsBoolean()
  is_searchable?: boolean;

  @ApiPropertyOptional({ example: true, description: 'Whether attribute is filterable' })
  @IsOptional()
  @IsBoolean()
  is_filterable?: boolean;

  @ApiPropertyOptional({ example: 1, description: 'Minimum length for string values' })
  @IsOptional()
  @IsInt()
  @Min(0)
  min_length?: number;

  @ApiPropertyOptional({ example: 100, description: 'Maximum length for string values' })
  @IsOptional()
  @IsInt()
  @Max(1000)
  max_length?: number;
}
