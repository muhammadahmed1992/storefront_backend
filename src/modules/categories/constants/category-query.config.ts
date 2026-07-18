import { SortDirection } from '@Common/query/parsed-query.types';

export type CategorySortKind = 'column';

export interface CategorySortDefinition {
  dbColumn: string;
  kind: CategorySortKind;
}

/** Single source of truth for category list query capabilities. */
export const CATEGORY_QUERY_CONFIG = {
  sortable: {
    name: { dbColumn: 'name', kind: 'column' },
    slug: { dbColumn: 'slug', kind: 'column' },
    createdAt: { dbColumn: 'created_at', kind: 'column' },
    updatedAt: { dbColumn: 'updated_at', kind: 'column' },
    displayOrder: { dbColumn: 'display_order', kind: 'column' },
    created_at: { dbColumn: 'created_at', kind: 'column' },
    updated_at: { dbColumn: 'updated_at', kind: 'column' },
    display_order: { dbColumn: 'display_order', kind: 'column' },
  },
  filterable: {},
  legacyParams: {},
  searchable: ['name', 'slug', 'description'] as const,
  defaultSort: { dbColumn: 'display_order', direction: 'asc' as SortDirection },
  lifecycle: { supportsInactive: true as const },
} as const satisfies {
  sortable: Record<string, CategorySortDefinition>;
  filterable: Record<string, never>;
  legacyParams: Record<string, never>;
  searchable: readonly string[];
  defaultSort: { dbColumn: string; direction: SortDirection };
  lifecycle: { supportsInactive: boolean };
};

export type CategorySortableInput = keyof typeof CATEGORY_QUERY_CONFIG.sortable;

/** Legacy snake_case sort fields accepted by GET /categories. */
export const CATEGORY_SORT_FIELDS = [
  ...new Set(
    Object.values(CATEGORY_QUERY_CONFIG.sortable).map((entry) => entry.dbColumn),
  ),
] as Array<
  (typeof CATEGORY_QUERY_CONFIG.sortable)[CategorySortableInput]['dbColumn']
>;

export const CATEGORY_SEARCH_COLUMNS = [...CATEGORY_QUERY_CONFIG.searchable] as const;

export function isCategorySortableField(field: string): field is CategorySortableInput {
  return field in CATEGORY_QUERY_CONFIG.sortable;
}

export function resolveCategorySortDefinition(field: string): CategorySortDefinition | null {
  if (!isCategorySortableField(field)) {
    return null;
  }
  return CATEGORY_QUERY_CONFIG.sortable[field];
}

export function getCategorySortDefinitionByColumn(
  dbColumn: string,
): CategorySortDefinition | null {
  const match = Object.values(CATEGORY_QUERY_CONFIG.sortable).find(
    (entry) => entry.dbColumn === dbColumn,
  );
  return match ?? null;
}
