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
import { ProductListQueryDto } from '../dto/product-list-query.dto';
import {
  isProductSortableField,
  PRODUCT_QUERY_CONFIG,
  resolveProductSortColumn,
} from '../constants/product-query.config';

export interface ProductListQueryContext {
  parsedQuery: ParsedQuery;
  search?: string;
  lifecycleStatus: CatalogLifecycleStatus;
}

const LEGACY_FILTER_FIELDS = new Set([
  'categoryId',
  'brandId',
  'minPrice',
  'maxPrice',
  'purchasable',
]);

/** Maps validated DTO (+ optional pipe output) into a product-scoped ParsedQuery. */
export function resolveProductListQuery(
  dto: ProductListQueryDto,
  pipeParsed?: ParsedQuery,
): ProductListQueryContext {
  const { page, limit } = normalizePagination(dto.page, dto.limit, dto.pageSize);
  const lifecycleStatus = resolveLifecycleStatus(dto);
  const search = normalizeSearchTerm(dto.search);

  const andFilters = buildLegacyFilters(dto);
  const pipeFilters = (pipeParsed?.where.and ?? []).filter(
    (filter) => !LEGACY_FILTER_FIELDS.has(filter.field),
  );

  for (const filter of pipeFilters) {
    assertFilterableField(filter.field);
  }

  const orderBy = resolveProductOrderBy(dto.sort, dto.order, pipeParsed?.orderBy);

  return {
    parsedQuery: {
      page,
      pageSize: limit,
      where: {
        and: [...andFilters, ...pipeFilters],
        or: pipeParsed?.where.or ?? [],
      },
      orderBy,
    },
    search,
    lifecycleStatus,
  };
}

function buildLegacyFilters(dto: ProductListQueryDto): ParsedFieldFilter[] {
  const filters: ParsedFieldFilter[] = [];

  if (dto.categoryId != null && dto.categoryId > 0) {
    filters.push({ field: 'categoryId', operator: 'eq', value: dto.categoryId });
  }
  if (dto.brandId != null && dto.brandId > 0) {
    filters.push({ field: 'brandId', operator: 'eq', value: dto.brandId });
  }
  if (dto.minPrice != null) {
    filters.push({ field: 'minPrice', operator: 'gte', value: dto.minPrice });
  }
  if (dto.maxPrice != null) {
    filters.push({ field: 'maxPrice', operator: 'lte', value: dto.maxPrice });
  }
  if (dto.purchasable) {
    filters.push({ field: 'purchasable', operator: 'eq', value: true });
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

function resolveProductOrderBy(
  sort?: string,
  order?: string,
  pipeOrderBy?: ParsedOrderBy | null,
): ParsedOrderBy {
  const requestedField = sort?.trim() || pipeOrderBy?.field?.trim();

  if (!requestedField) {
    return {
      field: PRODUCT_QUERY_CONFIG.defaultSort.field,
      direction: normalizeSortDirection(
        order ?? pipeOrderBy?.direction ?? PRODUCT_QUERY_CONFIG.defaultSort.direction,
      ),
    };
  }

  if (!isProductSortableField(requestedField)) {
    throw new BadRequestException(`Unsupported sort field "${requestedField}".`);
  }

  const column = resolveProductSortColumn(requestedField);
  if (!column) {
    throw new BadRequestException(`Unsupported sort field "${requestedField}".`);
  }

  return { field: column, direction: normalizeSortDirection(order ?? pipeOrderBy?.direction) };
}

function normalizeSortDirection(value?: string | SortDirection): SortDirection {
  const direction = String(value ?? PRODUCT_QUERY_CONFIG.defaultSort.direction).toLowerCase();
  if (direction === 'asc' || direction === 'desc') {
    return direction;
  }
  throw new BadRequestException('sortDir must be either "asc" or "desc".');
}

function assertFilterableField(field: string): void {
  if (!field.includes('.') && field in PRODUCT_QUERY_CONFIG.filterable) {
    return;
  }
  throw new BadRequestException(`Unsupported filter field "${field}".`);
}
