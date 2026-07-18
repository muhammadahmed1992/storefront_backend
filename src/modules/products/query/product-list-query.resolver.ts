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
  PRODUCT_LEGACY_FILTER_FIELDS,
  PRODUCT_QUERY_CONFIG,
  resolveProductSortDefinition,
} from '../constants/product-query.config';

type LegacyParamRule =
  (typeof PRODUCT_QUERY_CONFIG.legacyParams)[keyof typeof PRODUCT_QUERY_CONFIG.legacyParams];

export interface ProductListQueryContext {
  parsedQuery: ParsedQuery;
  search?: string;
  lifecycleStatus: CatalogLifecycleStatus;
  offset: number;
}

/** Maps validated DTO (+ optional pipe output) into a product-scoped ParsedQuery. */
export function resolveProductListQuery(
  dto: ProductListQueryDto,
  pipeParsed?: ParsedQuery,
): ProductListQueryContext {
  const { page, limit } = normalizePagination(dto.page, dto.limit, dto.pageSize);
  const lifecycleStatus = resolveLifecycleStatus(dto);
  const search = normalizeSearchTerm(dto.search);

  const legacyFilters = buildLegacyFilters(dto);
  const pipeFilters = (pipeParsed?.where.and ?? []).filter(
    (filter) => !PRODUCT_LEGACY_FILTER_FIELDS.has(filter.field),
  );

  assertFilterFields([...legacyFilters, ...pipeFilters]);
  assertFilterFields((pipeParsed?.where.or ?? []).flat());

  const orderBy = resolveProductOrderBy(dto.sort, dto.order, pipeParsed?.orderBy);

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
  };
}

function buildLegacyFilters(dto: ProductListQueryDto): ParsedFieldFilter[] {
  const filters: ParsedFieldFilter[] = [];

  for (const [param, rule] of Object.entries(PRODUCT_QUERY_CONFIG.legacyParams)) {
    const raw = dto[param as keyof ProductListQueryDto];
    const legacyRule = rule as LegacyParamRule;

    if ('positiveInt' in legacyRule && legacyRule.positiveInt) {
      if (raw == null || !Number.isInteger(raw) || Number(raw) <= 0) {
        continue;
      }
      filters.push({
        field: legacyRule.field,
        operator: legacyRule.operator,
        value: raw as number,
      });
      continue;
    }

    if ('truthy' in legacyRule && legacyRule.truthy) {
      if (!raw) {
        continue;
      }
      filters.push({
        field: legacyRule.field,
        operator: legacyRule.operator,
        value: 'value' in legacyRule ? legacyRule.value ?? true : true,
      });
      continue;
    }

    if (raw == null) {
      continue;
    }

    filters.push({
      field: legacyRule.field,
      operator: legacyRule.operator,
      value: raw as number,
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

function resolveProductOrderBy(
  sort?: string,
  order?: string,
  pipeOrderBy?: ParsedOrderBy | null,
): ParsedOrderBy {
  const requestedField = sort?.trim() || pipeOrderBy?.field?.trim();

  if (!requestedField) {
    return {
      field: PRODUCT_QUERY_CONFIG.defaultSort.dbColumn,
      direction: normalizeSortDirection(
        order ?? pipeOrderBy?.direction ?? PRODUCT_QUERY_CONFIG.defaultSort.direction,
      ),
    };
  }

  if (!isProductSortableField(requestedField)) {
    throw new BadRequestException(`Unsupported sort field "${requestedField}".`);
  }

  const definition = resolveProductSortDefinition(requestedField);
  if (!definition) {
    throw new BadRequestException(`Unsupported sort field "${requestedField}".`);
  }

  return {
    field: definition.dbColumn,
    direction: normalizeSortDirection(order ?? pipeOrderBy?.direction),
  };
}

function normalizeSortDirection(value?: string | SortDirection): SortDirection {
  const direction = String(value ?? PRODUCT_QUERY_CONFIG.defaultSort.direction).toLowerCase();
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
    if (!(filter.field in PRODUCT_QUERY_CONFIG.filterable)) {
      throw new BadRequestException(`Unsupported filter field "${filter.field}".`);
    }
  }
}
