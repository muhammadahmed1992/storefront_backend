import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsBoolean, IsIn, IsInt, IsOptional, Min } from 'class-validator';
import { ListQueryDto } from '@Common/query/list-query.dto';
import {
  CATALOG_LIFECYCLE_STATUSES,
  CatalogLifecycleStatus,
} from '@Common/utils/catalog-lifecycle';

export class ProductListQueryDto extends ListQueryDto {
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

  /** @deprecated Use limit */
  @ApiPropertyOptional({ deprecated: true })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  pageSize?: number;
}

/** @deprecated Use ProductListQueryDto */
export class ProductFilterDto extends ProductListQueryDto {}

export const PRODUCT_SORT_FIELDS = [
  'name',
  'created_at',
  'updated_at',
  'slug',
  'selling_price',
] as const;

export const PRODUCT_SEARCH_COLUMNS = ['p.name', 'p.slug', 'p.description'] as const;
