import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsInt, IsOptional, IsString, Min } from 'class-validator';

export class ProductIngredientDto {
  @ApiProperty()
  @IsInt()
  @Min(1)
  ingredientId: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  concentration?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsInt()
  displayOrder?: number;
}
