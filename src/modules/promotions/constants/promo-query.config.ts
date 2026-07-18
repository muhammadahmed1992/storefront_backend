import { SortDirection } from '@Common/query/parsed-query.types';

export interface PromoSortDefinition {
  dbColumn: string;
}

/** Single source of truth for promo list query capabilities. */
export const PROMO_QUERY_CONFIG = {
  sortable: {
    code: { dbColumn: 'code' },
    createdAt: { dbColumn: 'created_at' },
    validFrom: { dbColumn: 'valid_from' },
    validUntil: { dbColumn: 'valid_until' },
    created_at: { dbColumn: 'created_at' },
    valid_from: { dbColumn: 'valid_from' },
    valid_until: { dbColumn: 'valid_until' },
  },
  searchable: ['code'] as const,
  defaultSort: { dbColumn: 'created_at', direction: 'desc' as SortDirection },
  lifecycle: {},
} as const satisfies {
  sortable: Record<string, PromoSortDefinition>;
  searchable: readonly string[];
  defaultSort: { dbColumn: string; direction: SortDirection };
  lifecycle: Record<string, never>;
};

export type PromoSortableInput = keyof typeof PROMO_QUERY_CONFIG.sortable;

export const PROMO_SORT_FIELDS = [
  ...new Set(
    Object.values(PROMO_QUERY_CONFIG.sortable).map((entry) => entry.dbColumn),
  ),
] as Array<
  (typeof PROMO_QUERY_CONFIG.sortable)[PromoSortableInput]['dbColumn']
>;

export const PROMO_SEARCH_COLUMNS = [...PROMO_QUERY_CONFIG.searchable];

export function isPromoSortableField(field: string): field is PromoSortableInput {
  return field in PROMO_QUERY_CONFIG.sortable;
}

export function resolvePromoSortDefinition(field: string): PromoSortDefinition | null {
  if (!isPromoSortableField(field)) {
    return null;
  }
  return PROMO_QUERY_CONFIG.sortable[field];
}

export function getPromoSortDefinitionByColumn(
  dbColumn: string,
): PromoSortDefinition | null {
  const match = Object.values(PROMO_QUERY_CONFIG.sortable).find(
    (entry) => entry.dbColumn === dbColumn,
  );
  return match ?? null;
}
