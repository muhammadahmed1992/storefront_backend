import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsBoolean, IsIn, IsInt, IsOptional, IsString, Min } from 'class-validator';
import {
  CATALOG_LIFECYCLE_STATUSES,
  CatalogLifecycleStatus,
} from '@Common/utils/catalog-lifecycle';

export class ProductFilterDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  search?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  categoryId?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  brandId?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @Type(() => Number)
  minPrice?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @Type(() => Number)
  maxPrice?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @Type(() => Boolean)
  @IsBoolean()
  isActive?: boolean;

  @ApiPropertyOptional({
    enum: CATALOG_LIFECYCLE_STATUSES,
    default: 'active',
    description: 'Lifecycle filter (preferred over isActive when set explicitly)',
  })
  @IsOptional()
  @IsIn(CATALOG_LIFECYCLE_STATUSES)
  status?: CatalogLifecycleStatus;

  @ApiPropertyOptional({
    description:
      'When true, only returns products that are purchasable (is_active and at least one active variant)',
  })
  @IsOptional()
  @Type(() => Boolean)
  @IsBoolean()
  purchasable?: boolean;

  @ApiPropertyOptional({ default: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number;

  @ApiPropertyOptional({ default: 24 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  pageSize?: number;
}
