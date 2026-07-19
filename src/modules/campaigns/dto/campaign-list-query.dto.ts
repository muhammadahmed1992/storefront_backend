import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsOptional } from 'class-validator';
import {
  CATALOG_LIFECYCLE_STATUSES,
  CatalogLifecycleStatus,
} from '@Common/utils/catalog-lifecycle';

/** Business-only query params for campaign list endpoints. Pagination/sort/filter live in ParsedQuery. */
export class CampaignListQueryDto {
  @ApiPropertyOptional({
    enum: CATALOG_LIFECYCLE_STATUSES,
    default: 'active',
  })
  @IsOptional()
  @IsIn(CATALOG_LIFECYCLE_STATUSES)
  status?: CatalogLifecycleStatus;
}

export {
  CAMPAIGN_SORT_FIELDS,
  CAMPAIGN_SEARCH_COLUMNS,
} from '../constants/campaign-query.config';
