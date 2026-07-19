import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsOptional } from 'class-validator';
import {
  CATALOG_LIFECYCLE_STATUSES,
  CatalogLifecycleStatus,
} from '@Common/utils/catalog-lifecycle';

/** Business-only query params for GET /promotions. Pagination/sort/filter live in ParsedQuery. */
export class PromoListQueryDto {
  @ApiPropertyOptional({
    enum: CATALOG_LIFECYCLE_STATUSES,
    default: 'active',
  })
  @IsOptional()
  @IsIn(CATALOG_LIFECYCLE_STATUSES)
  status?: CatalogLifecycleStatus;
}

export {
  PROMO_SORT_FIELDS,
  PROMO_SEARCH_COLUMNS,
} from '../constants/promo-query.config';
