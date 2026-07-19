import { ParsedQuery } from '@Common/query/parsed-query.types';
import { normalizeSearchTerm } from '@Common/query/search.util';
import {
  CatalogLifecycleStatus,
  parseCatalogLifecycleFilter,
} from '@Common/utils/marketing-lifecycle';
import { CampaignListQueryDto } from '../dto/campaign-list-query.dto';
import {
  CAMPAIGN_QUERY_CONFIG,
  CampaignListMode,
  isCampaignSortableField,
  resolveCampaignSortDefinition,
} from '../constants/campaign-query.config';
import {
  assertFilterFields,
  resolveListOrderBy,
  resolveListPagination,
} from '@Common/query/list-query.resolver.util';

export interface CampaignListQueryContext {
  parsedQuery: ParsedQuery;
  search?: string;
  lifecycleStatus?: CatalogLifecycleStatus;
  offset: number;
  listMode: CampaignListMode;
}

/** Maps validated DTO (+ pipe ParsedQuery) into a campaign-scoped ParsedQuery. */
export function resolveCampaignListQuery(
  dto: CampaignListQueryDto,
  listMode: CampaignListMode,
  pipeParsed?: ParsedQuery,
): CampaignListQueryContext {
  const { page, pageSize, offset } = resolveListPagination(pipeParsed);
  const search = normalizeSearchTerm(dto.search);
  const lifecycleStatus =
    listMode === 'admin' ? parseCatalogLifecycleFilter(dto.status) : undefined;

  const pipeFilters = pipeParsed?.where.and ?? [];

  assertFilterFields(pipeFilters, CAMPAIGN_QUERY_CONFIG.filterable);
  assertFilterFields((pipeParsed?.where.or ?? []).flat(), CAMPAIGN_QUERY_CONFIG.filterable);

  const defaultSort =
    listMode === 'admin'
      ? CAMPAIGN_QUERY_CONFIG.adminDefaultSort
      : CAMPAIGN_QUERY_CONFIG.storefrontDefaultSort;

  const orderBy = resolveListOrderBy(pipeParsed?.orderBy, {
    defaultSort,
    isSortableField: isCampaignSortableField,
    resolveSortDefinition: resolveCampaignSortDefinition,
  });

  return {
    parsedQuery: {
      page,
      pageSize,
      where: {
        and: pipeFilters,
        or: pipeParsed?.where.or ?? [],
      },
      orderBy,
    },
    search,
    lifecycleStatus,
    offset,
    listMode,
  };
}
