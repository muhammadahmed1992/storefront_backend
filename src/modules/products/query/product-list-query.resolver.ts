import {
  ParsedFieldFilter,
  ParsedQuery,
} from '@Common/query/parsed-query.types';
import { normalizeSearchTerm } from '@Common/query/search.util';
import {
  CatalogLifecycleStatus,
  parseCatalogLifecycleFilter,
} from '@Common/utils/catalog-lifecycle';
import { ProductListQueryDto } from '../dto/product-list-query.dto';
import {
  isProductSortableField,
  PRODUCT_QUERY_CONFIG,
  resolveProductSortDefinition,
} from '../constants/product-query.config';
import {
  assertFilterFields,
  resolveListOrderBy,
  resolveListPagination,
} from '@Common/query/list-query.resolver.util';

export interface ProductListQueryContext {
  parsedQuery: ParsedQuery;
  search?: string;
  lifecycleStatus: CatalogLifecycleStatus;
  offset: number;
}

/** Maps validated DTO (+ pipe ParsedQuery) into a product-scoped execution context. */
export function resolveProductListQuery(
  dto: ProductListQueryDto,
  pipeParsed?: ParsedQuery,
): ProductListQueryContext {
  const { page, pageSize, offset } = resolveListPagination(pipeParsed);
  const lifecycleStatus = resolveLifecycleStatus(dto);
  const search = normalizeSearchTerm(dto.search);

  const dtoFilters = buildProductDtoFilters(dto);
  const pipeFilters = pipeParsed?.where.and ?? [];

  assertFilterFields([...dtoFilters, ...pipeFilters], PRODUCT_QUERY_CONFIG.filterable);
  assertFilterFields((pipeParsed?.where.or ?? []).flat(), PRODUCT_QUERY_CONFIG.filterable);

  const orderBy = resolveListOrderBy(pipeParsed?.orderBy, {
    defaultSort: PRODUCT_QUERY_CONFIG.defaultSort,
    isSortableField: isProductSortableField,
    resolveSortDefinition: resolveProductSortDefinition,
  });

  return {
    parsedQuery: {
      page,
      pageSize,
      where: {
        and: [...dtoFilters, ...pipeFilters],
        or: pipeParsed?.where.or ?? [],
      },
      orderBy,
    },
    search,
    lifecycleStatus,
    offset,
  };
}

function buildProductDtoFilters(dto: ProductListQueryDto): ParsedFieldFilter[] {
  const filters: ParsedFieldFilter[] = [];

  if (dto.purchasable) {
    filters.push({
      field: 'purchasable',
      operator: 'eq',
      value: true,
    });
  }

  return filters;
}

function resolveLifecycleStatus(dto: ProductListQueryDto): CatalogLifecycleStatus {
  if (dto.status) {
    return parseCatalogLifecycleFilter(dto.status);
  }
  if (dto.isActive === true) {
    return 'active';
  }
  if (dto.isActive === false) {
    return 'inactive';
  }
  return 'active';
}
