import { BadRequestException } from '@nestjs/common';
import {
  DEFAULT_PARSED_PAGE,
  DEFAULT_PARSED_PAGE_SIZE,
  FILTER_OPERATORS,
  FilterOperator,
  MAX_PARSED_PAGE_SIZE,
  PARSED_QUERY_PARAM_KEYS,
  ParsedFieldFilter,
  ParsedOrderBy,
  ParsedQuery,
  ParsedWhereClause,
  SORT_DIRECTIONS,
  SortDirection,
} from './parsed-query.types';
import { normalizeSearchTerm } from './search.util';

const OPERATOR_SET = new Set<string>(FILTER_OPERATORS);
const RESERVED_ROOT_KEYS = new Set([
  'page',
  'pageSize',
  'sortBy',
  'sortDir',
  'filter',
]);

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function assertOperator(operator: string): FilterOperator {
  if (!OPERATOR_SET.has(operator)) {
    throw new BadRequestException(`Unsupported filter operator "${operator}".`);
  }
  return operator as FilterOperator;
}

function parseBoolean(value: string): boolean | null {
  const normalized = value.trim().toLowerCase();
  if (normalized === 'true') return true;
  if (normalized === 'false') return false;
  return null;
}

function parseDate(value: string): Date | null {
  const parsed = Date.parse(value);
  if (Number.isNaN(parsed)) return null;
  return new Date(parsed);
}

function coerceScalar(raw: unknown, operator: FilterOperator): string | number | boolean | Date {
  if (raw == null) {
    throw new BadRequestException(`Filter value is required for operator "${operator}".`);
  }

  if (typeof raw === 'boolean' || typeof raw === 'number') {
    return raw;
  }

  if (raw instanceof Date) {
    return raw;
  }

  const text = String(raw).trim();
  if (!text) {
    throw new BadRequestException(`Filter value is required for operator "${operator}".`);
  }

  if (operator === 'in' || operator === 'notIn') {
    throw new BadRequestException(`Operator "${operator}" expects a comma-separated list.`);
  }

  const bool = parseBoolean(text);
  if (bool !== null) return bool;

  const date = parseDate(text);
  if (date && /^\d{4}-\d{2}-\d{2}/.test(text)) {
    return date;
  }

  if (/^-?\d+(\.\d+)?$/.test(text)) {
    return Number(text);
  }

  return text;
}

function coerceFilterValue(raw: unknown, operator: FilterOperator) {
  if (operator === 'in' || operator === 'notIn') {
    const parts = Array.isArray(raw)
      ? raw.flatMap((entry) => String(entry).split(','))
      : String(raw).split(',');

    return parts
      .map((part) => part.trim())
      .filter(Boolean)
      .map((part) => coerceScalar(part, 'eq'));
  }

  return coerceScalar(raw, operator);
}

function parseFilterBranch(node: unknown, pathPrefix: string[] = []): ParsedFieldFilter[] {
  if (!isPlainObject(node)) return [];

  const filters: ParsedFieldFilter[] = [];

  for (const [key, value] of Object.entries(node)) {
    if (RESERVED_ROOT_KEYS.has(key)) continue;

    if (OPERATOR_SET.has(key)) {
      if (!pathPrefix.length) {
        throw new BadRequestException(`Filter operator "${key}" requires a field name.`);
      }
      filters.push({
        field: pathPrefix.join('.'),
        operator: assertOperator(key),
        value: coerceFilterValue(value, key as FilterOperator),
      });
      continue;
    }

    if (!isPlainObject(value)) continue;

    const operatorKeys = Object.keys(value).filter((entry) => OPERATOR_SET.has(entry));
    if (operatorKeys.length) {
      for (const operatorKey of operatorKeys) {
        filters.push({
          field: [...pathPrefix, key].join('.'),
          operator: assertOperator(operatorKey),
          value: coerceFilterValue(value[operatorKey], operatorKey as FilterOperator),
        });
      }
      continue;
    }

    const nestedKeys = Object.keys(value);
    const hasNestedObjects = nestedKeys.some((entry) => isPlainObject(value[entry]));
    if (nestedKeys.length > 0 && !hasNestedObjects) {
      throw new BadRequestException(
        `Unsupported filter operator "${nestedKeys[0]}".`,
      );
    }

    filters.push(...parseFilterBranch(value, [...pathPrefix, key]));
  }

  return filters;
}

function parseFilterRoot(filterNode: unknown): ParsedWhereClause {
  const where: ParsedWhereClause = { and: [], or: [] };
  if (!isPlainObject(filterNode)) return where;

  for (const [key, value] of Object.entries(filterNode)) {
    if (key === 'or') {
      if (!isPlainObject(value)) {
        throw new BadRequestException('filter[or] must be an object of OR branches.');
      }

      const branches = Object.keys(value)
        .sort((a, b) => Number(a) - Number(b))
        .map((branchKey) => parseFilterBranch(value[branchKey]));

      where.or.push(...branches.filter((branch) => branch.length > 0));
      continue;
    }

    where.and.push(...parseFilterBranch({ [key]: value }));
  }

  return where;
}

function parsePage(raw: unknown): number {
  if (raw == null || raw === '') return DEFAULT_PARSED_PAGE;
  const page = Number(raw);
  if (!Number.isInteger(page) || page < 1) {
    throw new BadRequestException('page must be an integer greater than or equal to 1.');
  }
  return page;
}

function parsePageSize(raw: unknown): number {
  if (raw == null || raw === '') return DEFAULT_PARSED_PAGE_SIZE;
  const pageSize = Number(raw);
  if (!Number.isInteger(pageSize) || pageSize < 1) {
    throw new BadRequestException('pageSize must be an integer greater than or equal to 1.');
  }
  if (pageSize > MAX_PARSED_PAGE_SIZE) {
    throw new BadRequestException(`pageSize must not be greater than ${MAX_PARSED_PAGE_SIZE}.`);
  }
  return pageSize;
}

function parseSortDir(raw: unknown): SortDirection {
  if (raw == null || raw === '') return 'desc';
  const direction = String(raw).trim().toLowerCase();
  if (!(SORT_DIRECTIONS as readonly string[]).includes(direction)) {
    throw new BadRequestException('sortDir must be either "asc" or "desc".');
  }
  return direction as SortDirection;
}

function parseOrderBy(sortBy: unknown, sortDir: unknown): ParsedOrderBy | null {
  if (sortBy == null || String(sortBy).trim() === '') return null;
  const field = String(sortBy).trim();
  if (!field) return null;
  return { field, direction: parseSortDir(sortDir) };
}

/** Whether a query key belongs to the ParsedQuery contract (not list DTOs). */
export function isParsedQueryParamKey(key: string): boolean {
  if ((PARSED_QUERY_PARAM_KEYS as readonly string[]).includes(key)) {
    return true;
  }
  return key.startsWith('filter[');
}

/**
 * Coalesce flat bracket keys (filter[field][op]) into a nested filter object.
 * Needed when Express uses the simple query parser instead of "extended".
 */
export function normalizeQueryRecord(raw: Record<string, unknown>): Record<string, unknown> {
  const hasBracketFilterKeys = Object.keys(raw).some((key) => key.startsWith('filter['));
  if (!hasBracketFilterKeys) {
    return raw;
  }

  const normalized: Record<string, unknown> = { ...raw };
  const filter: Record<string, unknown> = isPlainObject(normalized.filter)
    ? { ...(normalized.filter as Record<string, unknown>) }
    : {};

  const bracketRe = /^filter\[([^\]]+)\]\[([^\]]+)\]$/;
  for (const [key, value] of Object.entries(raw)) {
    const match = key.match(bracketRe);
    if (!match) continue;

    const [, field, operator] = match;
    if (!isPlainObject(filter[field])) {
      filter[field] = {};
    }
    (filter[field] as Record<string, unknown>)[operator] = value;
    delete normalized[key];
  }

  if (Object.keys(filter).length > 0) {
    normalized.filter = filter;
  }

  return normalized;
}

/** Remove ParsedQuery-owned keys so ValidationPipe validates business DTO fields only. */
export function stripParsedQueryParams(query: Record<string, unknown>): Record<string, unknown> {
  const stripped: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(query)) {
    if (!isParsedQueryParamKey(key)) {
      stripped[key] = value;
    }
  }
  return stripped;
}

/** Parses raw Express query object into a generic ParsedQuery structure. */
export function parseQueryRecord(query: Record<string, unknown>): ParsedQuery {
  const normalized = normalizeQueryRecord(query);
  const page = parsePage(normalized.page);
  const pageSize = parsePageSize(normalized.pageSize);
  const orderBy = parseOrderBy(normalized.sortBy, normalized.sortDir);
  const where = parseFilterRoot(normalized.filter);
  const search = normalizeSearchTerm(
    typeof normalized.search === 'string' ? normalized.search : undefined,
  );

  return { page, pageSize, where, orderBy, search };
}

export function emptyParsedQuery(): ParsedQuery {
  return {
    page: DEFAULT_PARSED_PAGE,
    pageSize: DEFAULT_PARSED_PAGE_SIZE,
    where: { and: [], or: [] },
    orderBy: null,
    search: undefined,
  };
}
