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
} from '@Common/utils/catalog-lifecycle';
import { BrandListQueryDto } from '../dto/brand-list-query.dto';
import {
  BRAND_QUERY_CONFIG,
  isBrandSortableField,
  resolveBrandSortDefinition,
} from '../constants/brand-query.config';

export interface BrandListQueryContext {
  parsedQuery: ParsedQuery;
  search?: string;
  lifecycleStatus: CatalogLifecycleStatus;
  offset: number;
}

/** Maps validated DTO (+ optional pipe output) into a brand-scoped ParsedQuery. */
export function resolveBrandListQuery(
  dto: BrandListQueryDto,
  pipeParsed?: ParsedQuery,
): BrandListQueryContext {
  const { page, limit } = normalizePagination(dto.page, dto.limit);
  const lifecycleStatus = parseCatalogLifecycleFilter(dto.status);
  const search = normalizeSearchTerm(dto.search);

  assertFilterFields(pipeParsed?.where.and ?? []);
  assertFilterFields((pipeParsed?.where.or ?? []).flat());

  const orderBy = resolveBrandOrderBy(dto.sort, dto.order, pipeParsed?.orderBy);

  return {
    parsedQuery: {
      page,
      pageSize: limit,
      where: {
        and: pipeParsed?.where.and ?? [],
        or: pipeParsed?.where.or ?? [],
      },
      orderBy,
    },
    search,
    lifecycleStatus,
    offset: (page - 1) * limit,
  };
}

function resolveBrandOrderBy(
  sort?: string,
  order?: string,
  pipeOrderBy?: ParsedOrderBy | null,
): ParsedOrderBy {
  const requestedField = sort?.trim() || pipeOrderBy?.field?.trim();

  if (!requestedField) {
    return {
      field: BRAND_QUERY_CONFIG.defaultSort.dbColumn,
      direction: normalizeSortDirection(
        order ?? pipeOrderBy?.direction ?? BRAND_QUERY_CONFIG.defaultSort.direction,
      ),
    };
  }

  if (!isBrandSortableField(requestedField)) {
    throw new BadRequestException(`Unsupported sort field "${requestedField}".`);
  }

  const definition = resolveBrandSortDefinition(requestedField);
  if (!definition) {
    throw new BadRequestException(`Unsupported sort field "${requestedField}".`);
  }

  return {
    field: definition.dbColumn,
    direction: normalizeSortDirection(order ?? pipeOrderBy?.direction),
  };
}

function normalizeSortDirection(value?: string | SortDirection): SortDirection {
  const direction = String(value ?? BRAND_QUERY_CONFIG.defaultSort.direction).toLowerCase();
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
    if (!(filter.field in BRAND_QUERY_CONFIG.filterable)) {
      throw new BadRequestException(`Unsupported filter field "${filter.field}".`);
    }
  }
}
