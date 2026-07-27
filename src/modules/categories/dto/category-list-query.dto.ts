import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsOptional } from 'class-validator';
import {
  CATALOG_LIFECYCLE_STATUSES,
  CatalogLifecycleStatus,
} from '@Common/utils/catalog-lifecycle';

/** Business-only query params for GET /categories. Pagination/sort/filter live in ParsedQuery. */
export class CategoryListQueryDto {
  @ApiPropertyOptional({
    enum: CATALOG_LIFECYCLE_STATUSES,
    default: 'active',
    description: 'Filter by catalog lifecycle status',
  })
  @IsOptional()
  @IsIn(CATALOG_LIFECYCLE_STATUSES)
  status?: CatalogLifecycleStatus;
}

export {
  CATEGORY_SORT_FIELDS,
  CATEGORY_SEARCH_COLUMNS,
} from '../constants/category-query.config';
