import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsOptional, IsString } from 'class-validator';
import { ListQueryDto } from '@Common/query/list-query.dto';
import {
  CATALOG_LIFECYCLE_STATUSES,
  CatalogLifecycleStatus,
} from '@Common/utils/catalog-lifecycle';
import { CAMPAIGN_TARGET_TYPES, CampaignTargetType } from './campaign.dto';

export class CampaignListQueryDto extends ListQueryDto {
  @ApiPropertyOptional({
    enum: CATALOG_LIFECYCLE_STATUSES,
    default: 'active',
  })
  @IsOptional()
  @IsIn(CATALOG_LIFECYCLE_STATUSES)
  status?: CatalogLifecycleStatus;

  @ApiPropertyOptional({ enum: CAMPAIGN_TARGET_TYPES })
  @IsOptional()
  @IsString()
  @IsIn([...CAMPAIGN_TARGET_TYPES])
  targetType?: CampaignTargetType;
}

export const CAMPAIGN_SORT_FIELDS = [
  'title',
  'created_at',
  'valid_from',
  'valid_until',
] as const;

export const CAMPAIGN_SEARCH_COLUMNS = ['title', 'description', 'code'] as const;
