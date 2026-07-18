import { BadRequestException } from '@nestjs/common';
import {
  ParsedFieldFilter,
  ParsedOrderBy,
  ParsedQuery,
  SortDirection,
} from '@Common/query/parsed-query.types';
import { normalizePagination } from '@Common/query/pagination.util';
import { normalizeSearchTerm } from '@Common/query/search.util';
import {
  CatalogLifecycleStatus,
  parseCatalogLifecycleFilter,
} from '@Common/utils/marketing-lifecycle';
import { normalizeCampaignTargetType } from '../campaign-target.constants';
import { CampaignListQueryDto } from '../dto/campaign-list-query.dto';
import {
  CAMPAIGN_LEGACY_FILTER_FIELDS,
  CAMPAIGN_QUERY_CONFIG,
  CampaignListMode,
  isCampaignSortableField,
  resolveCampaignSortDefinition,
} from '../constants/campaign-query.config';

type LegacyParamRule =
  (typeof CAMPAIGN_QUERY_CONFIG.legacyParams)[keyof typeof CAMPAIGN_QUERY_CONFIG.legacyParams];

export interface CampaignListQueryContext {
  parsedQuery: ParsedQuery;
  search?: string;
  lifecycleStatus?: CatalogLifecycleStatus;
  offset: number;
  listMode: CampaignListMode;
}

/** Maps validated DTO (+ optional pipe output) into a campaign-scoped ParsedQuery. */
export function resolveCampaignListQuery(
  dto: CampaignListQueryDto,
  listMode: CampaignListMode,
  pipeParsed?: ParsedQuery,
): CampaignListQueryContext {
  const { page, limit } = normalizePagination(dto.page, dto.limit);
  const search = normalizeSearchTerm(dto.search);
  const lifecycleStatus =
    listMode === 'admin' ? resolveLifecycleStatus(dto) : undefined;

  const legacyFilters = buildLegacyFilters(dto);
  const pipeFilters = (pipeParsed?.where.and ?? []).filter(
    (filter) => !CAMPAIGN_LEGACY_FILTER_FIELDS.has(filter.field),
  );

  assertFilterFields([...legacyFilters, ...pipeFilters]);
  assertFilterFields((pipeParsed?.where.or ?? []).flat());

  const orderBy = resolveCampaignOrderBy(listMode, dto.sort, dto.order, pipeParsed?.orderBy);

  return {
    parsedQuery: {
      page,
      pageSize: limit,
      where: {
        and: [...legacyFilters, ...pipeFilters],
        or: pipeParsed?.where.or ?? [],
      },
      orderBy,
    },
    search,
    lifecycleStatus,
    offset: (page - 1) * limit,
    listMode,
  };
}

function buildLegacyFilters(dto: CampaignListQueryDto): ParsedFieldFilter[] {
  const filters: ParsedFieldFilter[] = [];

  for (const [param, rule] of Object.entries(CAMPAIGN_QUERY_CONFIG.legacyParams)) {
    const raw = dto[param as keyof CampaignListQueryDto];
    const legacyRule = rule as LegacyParamRule;

    if (param === 'targetType') {
      if (!raw || typeof raw !== 'string') {
        continue;
      }
      filters.push({
        field: legacyRule.field,
        operator: legacyRule.operator,
        value: normalizeCampaignTargetType(raw),
      });
      continue;
    }

    if (raw == null) {
      continue;
    }

    filters.push({
      field: legacyRule.field,
      operator: legacyRule.operator,
      value: raw as string,
    });
  }

  return filters;
}

function resolveLifecycleStatus(dto: CampaignListQueryDto): CatalogLifecycleStatus {
  if (dto.status) {
    return parseCatalogLifecycleFilter(dto.status);
  }
  return 'active';
}

function resolveCampaignOrderBy(
  listMode: CampaignListMode,
  sort?: string,
  order?: string,
  pipeOrderBy?: ParsedOrderBy | null,
): ParsedOrderBy {
  const defaultSort =
    listMode === 'admin'
      ? CAMPAIGN_QUERY_CONFIG.adminDefaultSort
      : CAMPAIGN_QUERY_CONFIG.storefrontDefaultSort;
  const requestedField = sort?.trim() || pipeOrderBy?.field?.trim();

  if (!requestedField) {
    return {
      field: defaultSort.dbColumn,
      direction: normalizeSortDirection(
        order ?? pipeOrderBy?.direction ?? defaultSort.direction,
      ),
    };
  }

  if (!isCampaignSortableField(requestedField)) {
    throw new BadRequestException(`Unsupported sort field "${requestedField}".`);
  }

  const definition = resolveCampaignSortDefinition(requestedField);
  if (!definition) {
    throw new BadRequestException(`Unsupported sort field "${requestedField}".`);
  }

  return {
    field: definition.dbColumn,
    direction: normalizeSortDirection(order ?? pipeOrderBy?.direction),
  };
}

function normalizeSortDirection(value?: string | SortDirection): SortDirection {
  const direction = String(value ?? CAMPAIGN_QUERY_CONFIG.adminDefaultSort.direction).toLowerCase();
  if (direction === 'asc' || direction === 'desc') {
    return direction;
  }
  throw new BadRequestException('sortDir must be either "asc" or "desc".');
}

function assertFilterFields(filters: ParsedFieldFilter[]): void {
  for (const filter of filters) {
    if (filter.field.includes('.')) {
      throw new BadRequestException(`Unsupported filter field "${filter.field}".`);
    }
    if (!(filter.field in CAMPAIGN_QUERY_CONFIG.filterable)) {
      throw new BadRequestException(`Unsupported filter field "${filter.field}".`);
    }
  }
}
