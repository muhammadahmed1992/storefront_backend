import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsBoolean, IsIn, IsOptional } from 'class-validator';
import {
  CATALOG_LIFECYCLE_STATUSES,
  CatalogLifecycleStatus,
} from '@Common/utils/catalog-lifecycle';

/** Business-only query params for GET /products. Pagination/sort/filter live in ParsedQuery. */
export class ProductListQueryDto {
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
      'When true, only returns purchasable products (active, at least one active in-stock variant)',
  })
  @IsOptional()
  @Type(() => Boolean)
  @IsBoolean()
  purchasable?: boolean;
}

/** @deprecated Use ProductListQueryDto */
export class ProductFilterDto extends ProductListQueryDto {}

export {
  PRODUCT_SORT_FIELDS,
  PRODUCT_SEARCH_COLUMNS,
} from '../constants/product-query.config';
