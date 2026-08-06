import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsInt, IsOptional, Max, Min } from 'class-validator';

export class GenerateProductsDto {
  @ApiPropertyOptional({
    example: 1,
    description:
      'Existing brand ID to assign products to. When missing or not found, the catalog brand is created or reused.',
  })
  @IsOptional()
  @IsInt()
  @Min(1)
  vendorId?: number;

  @ApiProperty({ example: 50, description: 'Number of products to generate' })
  @IsInt()
  @Min(1)
  @Max(500)
  count: number;
}

export class GenerateProductsResponseDto {
  @ApiProperty({ example: 50 })
  requested: number;

  @ApiProperty({ example: 50 })
  created: number;

  @ApiProperty({ example: 112 })
  variantsCreated: number;
}

export class ClearGeneratedProductsDto {
  @ApiPropertyOptional({
    example: 35,
    description:
      'Brand ID whose generated catalog products should be removed. Defaults to the catalog brand (Pharmaceris).',
  })
  @IsOptional()
  @IsInt()
  @Min(1)
  vendorId?: number;
}

export class ClearGeneratedProductsResponseDto {
  @ApiProperty({ example: 35 })
  brandId: number;

  @ApiProperty({ example: 'Pharmaceris' })
  brandName: string;

  @ApiProperty({ example: 50 })
  deleted: number;
}
