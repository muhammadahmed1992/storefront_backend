import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsString, IsNotEmpty, IsInt, IsOptional } from 'class-validator';

export class CreateAttributeValueDto {
  @ApiProperty({ example: 1, description: 'Attribute type ID' })
  @IsInt()
  @IsNotEmpty()
  attribute_type_id: number;

  @ApiProperty({ example: 'Small', description: 'Attribute value' })
  @IsString()
  @IsNotEmpty()
  value: string;

  @ApiPropertyOptional({ example: 'Small Size', description: 'Display name for UI' })
  @IsOptional()
  @IsString()
  display_name?: string;

  @ApiPropertyOptional({ example: 1, description: 'Display order for sorting' })
  @IsOptional()
  @IsInt()
  display_order?: number;
}
