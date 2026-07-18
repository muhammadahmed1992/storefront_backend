import { SortDirection } from '@Common/query/parsed-query.types';

export type BrandSortKind = 'column';

export interface BrandSortDefinition {
  dbColumn: string;
  kind: BrandSortKind;
}

/** Single source of truth for brand list query capabilities. */
export const BRAND_QUERY_CONFIG = {
  sortable: {
    name: { dbColumn: 'name', kind: 'column' },
    slug: { dbColumn: 'slug', kind: 'column' },
    createdAt: { dbColumn: 'created_at', kind: 'column' },
    created_at: { dbColumn: 'created_at', kind: 'column' },
  },
  filterable: {},
  legacyParams: {},
  searchable: ['name', 'slug', 'description'] as const,
  defaultSort: { dbColumn: 'name', direction: 'asc' as SortDirection },
  lifecycle: { supportsInactive: false as const },
} as const satisfies {
  sortable: Record<string, BrandSortDefinition>;
  filterable: Record<string, never>;
  legacyParams: Record<string, never>;
  searchable: readonly string[];
  defaultSort: { dbColumn: string; direction: SortDirection };
  lifecycle: { supportsInactive: boolean };
};

export type BrandSortableInput = keyof typeof BRAND_QUERY_CONFIG.sortable;

/** Legacy snake_case sort fields accepted by GET /brands. */
export const BRAND_SORT_FIELDS = [
  ...new Set(
    Object.values(BRAND_QUERY_CONFIG.sortable).map((entry) => entry.dbColumn),
  ),
] as Array<(typeof BRAND_QUERY_CONFIG.sortable)[BrandSortableInput]['dbColumn']>;

export const BRAND_SEARCH_COLUMNS = [...BRAND_QUERY_CONFIG.searchable] as const;

export function isBrandSortableField(field: string): field is BrandSortableInput {
  return field in BRAND_QUERY_CONFIG.sortable;
}

export function resolveBrandSortDefinition(field: string): BrandSortDefinition | null {
  if (!isBrandSortableField(field)) {
    return null;
  }
  return BRAND_QUERY_CONFIG.sortable[field];
}

export function getBrandSortDefinitionByColumn(
  dbColumn: string,
): BrandSortDefinition | null {
  const match = Object.values(BRAND_QUERY_CONFIG.sortable).find(
    (entry) => entry.dbColumn === dbColumn,
  );
  return match ?? null;
}
