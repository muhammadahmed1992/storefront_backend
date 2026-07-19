import { BadRequestException } from '@nestjs/common';
import {
  ParsedFieldFilter,
  ParsedOrderBy,
  ParsedQuery,
  SortDirection,
} from './parsed-query.types';
import { emptyParsedQuery } from './parse-query.util';

export interface SortResolverConfig {
  defaultSort: { dbColumn: string; direction: SortDirection };
  isSortableField: (field: string) => boolean;
  resolveSortDefinition: (field: string) => { dbColumn: string } | null;
}

export function resolveListPagination(pipeParsed?: ParsedQuery) {
  const parsed = pipeParsed ?? emptyParsedQuery();
  const { page, pageSize } = parsed;
  return {
    page,
    pageSize,
    offset: (page - 1) * pageSize,
  };
}

export function resolveListOrderBy(
  pipeOrderBy: ParsedOrderBy | null | undefined,
  config: SortResolverConfig,
): ParsedOrderBy {
  const requestedField = pipeOrderBy?.field?.trim();

  if (!requestedField) {
    return {
      field: config.defaultSort.dbColumn,
      direction: normalizeSortDirection(
        pipeOrderBy?.direction ?? config.defaultSort.direction,
      ),
    };
  }

  if (!config.isSortableField(requestedField)) {
    throw new BadRequestException(`Unsupported sort field "${requestedField}".`);
  }

  const definition = config.resolveSortDefinition(requestedField);
  if (!definition) {
    throw new BadRequestException(`Unsupported sort field "${requestedField}".`);
  }

  return {
    field: definition.dbColumn,
    direction: normalizeSortDirection(pipeOrderBy?.direction),
  };
}

export function normalizeSortDirection(value?: string | SortDirection): SortDirection {
  const direction = String(value ?? 'desc').toLowerCase();
  if (direction === 'asc' || direction === 'desc') {
    return direction;
  }
  throw new BadRequestException('sortDir must be either "asc" or "desc".');
}

export function assertFilterFields(
  filters: ParsedFieldFilter[],
  filterable: Record<string, unknown>,
): void {
  for (const filter of filters) {
    if (filter.field.includes('.')) {
      throw new BadRequestException(`Unsupported filter field "${filter.field}".`);
    }
    if (!(filter.field in filterable)) {
      throw new BadRequestException(`Unsupported filter field "${filter.field}".`);
    }
  }
}
