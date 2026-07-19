import {
  ParsedQuery,
} from '@Common/query/parsed-query.types';
import { normalizeSearchTerm } from '@Common/query/search.util';
import {
  CatalogLifecycleStatus,
  parseCatalogLifecycleFilter,
} from '@Common/utils/catalog-lifecycle';
import { CategoryListQueryDto } from '../dto/category-list-query.dto';
import {
  CATEGORY_QUERY_CONFIG,
  isCategorySortableField,
  resolveCategorySortDefinition,
} from '../constants/category-query.config';
import {
  assertFilterFields,
  resolveListOrderBy,
  resolveListPagination,
} from '@Common/query/list-query.resolver.util';

export interface CategoryListQueryContext {
  parsedQuery: ParsedQuery;
  search?: string;
  lifecycleStatus: CatalogLifecycleStatus;
  offset: number;
}

/** Maps validated DTO (+ pipe ParsedQuery) into a category-scoped ParsedQuery. */
export function resolveCategoryListQuery(
  dto: CategoryListQueryDto,
  pipeParsed?: ParsedQuery,
): CategoryListQueryContext {
  const { page, pageSize, offset } = resolveListPagination(pipeParsed);
  const lifecycleStatus = parseCatalogLifecycleFilter(dto.status);
  const search = normalizeSearchTerm(dto.search);

  assertFilterFields(pipeParsed?.where.and ?? [], CATEGORY_QUERY_CONFIG.filterable);
  assertFilterFields((pipeParsed?.where.or ?? []).flat(), CATEGORY_QUERY_CONFIG.filterable);

  const orderBy = resolveListOrderBy(pipeParsed?.orderBy, {
    defaultSort: CATEGORY_QUERY_CONFIG.defaultSort,
    isSortableField: isCategorySortableField,
    resolveSortDefinition: resolveCategorySortDefinition,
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
