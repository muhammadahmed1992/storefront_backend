import { BadRequestException } from '@nestjs/common';
import {
  ParsedFieldFilter,
  ParsedQuery,
} from '@Common/query/parsed-query.types';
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
import {
  resolveListOrderBy,
  resolveListPagination,
} from '@Common/query/list-query.resolver.util';

export interface PromoListQueryContext {
  parsedQuery: ParsedQuery;
  search?: string;
  lifecycleStatus: CatalogLifecycleStatus;
  offset: number;
}

/** Maps validated DTO (+ pipe ParsedQuery) into a promo-scoped ParsedQuery. */
export function resolvePromoListQuery(
  dto: PromoListQueryDto,
  pipeParsed?: ParsedQuery,
): PromoListQueryContext {
  const { page, pageSize, offset } = resolveListPagination(pipeParsed);
  const lifecycleStatus = parseCatalogLifecycleFilter(dto.status);
  const search = normalizeSearchTerm(dto.search);

  assertNoFilters(pipeParsed?.where.and ?? []);
  assertNoFilters((pipeParsed?.where.or ?? []).flat());

  const orderBy = resolveListOrderBy(pipeParsed?.orderBy, {
    defaultSort: PROMO_QUERY_CONFIG.defaultSort,
    isSortableField: isPromoSortableField,
    resolveSortDefinition: resolvePromoSortDefinition,
  });

  return {
    parsedQuery: {
      page,
      pageSize,
      where: {
        and: [],
        or: [],
      },
      orderBy,
    },
    search,
    lifecycleStatus,
    offset,
  };
}

function assertNoFilters(filters: ParsedFieldFilter[]): void {
  for (const filter of filters) {
    throw new BadRequestException(`Unsupported filter field "${filter.field}".`);
  }
}
