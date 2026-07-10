import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsOptional } from 'class-validator';
import {
  CATALOG_LIFECYCLE_STATUSES,
  CatalogLifecycleStatus,
} from '@Common/utils/catalog-lifecycle';

export class CatalogListQueryDto {
  @ApiPropertyOptional({
    enum: CATALOG_LIFECYCLE_STATUSES,
    default: 'active',
    description: 'Filter by catalog lifecycle status',
  })
  @IsOptional()
  @IsIn(CATALOG_LIFECYCLE_STATUSES)
  status?: CatalogLifecycleStatus;
}
