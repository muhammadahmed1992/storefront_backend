import {
  ParsedQuery,
} from '@Common/query/parsed-query.types';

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

import {

  assertFilterFields,

  resolveListOrderBy,

  resolveListPagination,

} from '@Common/query/list-query.resolver.util';



export interface BrandListQueryContext {

  parsedQuery: ParsedQuery;

  search?: string;

  lifecycleStatus: CatalogLifecycleStatus;

  offset: number;

}



/** Maps validated DTO (+ pipe ParsedQuery) into a brand-scoped ParsedQuery. */

export function resolveBrandListQuery(

  dto: BrandListQueryDto,

  pipeParsed?: ParsedQuery,

): BrandListQueryContext {

  const { page, pageSize, offset } = resolveListPagination(pipeParsed);

  const lifecycleStatus = parseCatalogLifecycleFilter(dto.status);

  const search = normalizeSearchTerm(dto.search);



  assertFilterFields(pipeParsed?.where.and ?? [], BRAND_QUERY_CONFIG.filterable);

  assertFilterFields((pipeParsed?.where.or ?? []).flat(), BRAND_QUERY_CONFIG.filterable);



  const orderBy = resolveListOrderBy(pipeParsed?.orderBy, {

    defaultSort: BRAND_QUERY_CONFIG.defaultSort,

    isSortableField: isBrandSortableField,

    resolveSortDefinition: resolveBrandSortDefinition,

  });



  return {

    parsedQuery: {

      page,

      pageSize,

      where: {

        and: pipeParsed?.where.and ?? [],

        or: pipeParsed?.where.or ?? [],

      },

      orderBy,

    },

    search,

    lifecycleStatus,

    offset,

  };

}

