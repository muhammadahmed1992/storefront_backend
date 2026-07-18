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
import { PromoListQueryDto } from '../dto/promo-list-query.dto';
import {
  isPromoSortableField,
  PROMO_QUERY_CONFIG,
  resolvePromoSortDefinition,
} from '../constants/promo-query.config';

export interface PromoListQueryContext {
  parsedQuery: ParsedQuery;
  search?: string;
  lifecycleStatus: CatalogLifecycleStatus;
  offset: number;
}

/** Maps validated DTO (+ optional pipe output) into a promo-scoped ParsedQuery. */
export function resolvePromoListQuery(
  dto: PromoListQueryDto,
  pipeParsed?: ParsedQuery,
): PromoListQueryContext {
  const { page, limit } = normalizePagination(dto.page, dto.limit);
  const lifecycleStatus = parseCatalogLifecycleFilter(dto.status);
  const search = normalizeSearchTerm(dto.search);

  assertNoFilters(pipeParsed?.where.and ?? []);
  assertNoFilters((pipeParsed?.where.or ?? []).flat());

  const orderBy = resolvePromoOrderBy(dto.sort, dto.order, pipeParsed?.orderBy);

  return {
    parsedQuery: {
      page,
      pageSize: limit,
      where: {
        and: [],
        or: [],
      },
      orderBy,
    },
    search,
    lifecycleStatus,
    offset: (page - 1) * limit,
  };
}

function resolvePromoOrderBy(
  sort?: string,
  order?: string,
  pipeOrderBy?: ParsedOrderBy | null,
): ParsedOrderBy {
  const requestedField = sort?.trim() || pipeOrderBy?.field?.trim();

  if (!requestedField) {
    return {
      field: PROMO_QUERY_CONFIG.defaultSort.dbColumn,
      direction: normalizeSortDirection(
        order ?? pipeOrderBy?.direction ?? PROMO_QUERY_CONFIG.defaultSort.direction,
      ),
    };
  }

  if (!isPromoSortableField(requestedField)) {
    throw new BadRequestException(`Unsupported sort field "${requestedField}".`);
  }

  const definition = resolvePromoSortDefinition(requestedField);
  if (!definition) {
    throw new BadRequestException(`Unsupported sort field "${requestedField}".`);
  }

  return {
    field: definition.dbColumn,
    direction: normalizeSortDirection(order ?? pipeOrderBy?.direction),
  };
}

function normalizeSortDirection(value?: string | SortDirection): SortDirection {
  const direction = String(value ?? PROMO_QUERY_CONFIG.defaultSort.direction).toLowerCase();
  if (direction === 'asc' || direction === 'desc') {
    return direction;
  }
  throw new BadRequestException('sortDir must be either "asc" or "desc".');
}

function assertNoFilters(filters: ParsedFieldFilter[]): void {
  for (const filter of filters) {
    throw new BadRequestException(`Unsupported filter field "${filter.field}".`);
  }
}
