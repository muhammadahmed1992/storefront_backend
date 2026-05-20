import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsInt, IsOptional, IsString, Min } from 'class-validator';

export class VariantAttributeDto {
  @ApiProperty()
  @IsInt()
  @Min(1)
  attributeTypeId: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsInt()
  @Min(1)
  attributeValueId?: number;

  @ApiPropertyOptional({ description: 'Free-form value when attributeValueId is omitted' })
  @IsOptional()
  @IsString()
  value?: string;
}
