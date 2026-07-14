import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsOptional } from 'class-validator';
import { ListQueryDto } from '@Common/query/list-query.dto';
import {
  CATALOG_LIFECYCLE_STATUSES,
  CatalogLifecycleStatus,
} from '@Common/utils/catalog-lifecycle';

export class CategoryListQueryDto extends ListQueryDto {
  @ApiPropertyOptional({
    enum: CATALOG_LIFECYCLE_STATUSES,
    default: 'active',
    description: 'Filter by catalog lifecycle status',
  })
  @IsOptional()
  @IsIn(CATALOG_LIFECYCLE_STATUSES)
  status?: CatalogLifecycleStatus;
}

export const CATEGORY_SORT_FIELDS = [
  'name',
  'created_at',
  'updated_at',
  'display_order',
  'slug',
] as const;

export const CATEGORY_SEARCH_COLUMNS = ['name', 'slug', 'description'] as const;
