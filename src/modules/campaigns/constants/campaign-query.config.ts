import { FilterOperator, SortDirection } from '@Common/query/parsed-query.types';

export type CampaignSortKind = 'column';
export type CampaignFilterKind = 'column';

export interface CampaignSortDefinition {
  dbColumn: string;
  kind: CampaignSortKind;
}

export interface CampaignFilterDefinition {
  kind: CampaignFilterKind;
  column?: string;
  operator?: FilterOperator;
}

/** Single source of truth for campaign list query capabilities. */
export const CAMPAIGN_QUERY_CONFIG = {
  sortable: {
    title: { dbColumn: 'title', kind: 'column' },
    createdAt: { dbColumn: 'created_at', kind: 'column' },
    created_at: { dbColumn: 'created_at', kind: 'column' },
    validFrom: { dbColumn: 'valid_from', kind: 'column' },
    valid_from: { dbColumn: 'valid_from', kind: 'column' },
    validUntil: { dbColumn: 'valid_until', kind: 'column' },
    valid_until: { dbColumn: 'valid_until', kind: 'column' },
  },
  filterable: {
    targetType: { kind: 'column', column: 'mc.target_type', operator: 'eq' },
  },
  legacyParams: {
    targetType: { field: 'targetType', operator: 'eq' },
  },
  searchable: ['title', 'description', 'code'] as const,
  adminDefaultSort: { dbColumn: 'created_at', direction: 'desc' as SortDirection },
  storefrontDefaultSort: { dbColumn: 'valid_from', direction: 'desc' as SortDirection },
  lifecycle: { tableOrAlias: 'mc' as const },
} as const satisfies {
  sortable: Record<string, CampaignSortDefinition>;
  filterable: Record<string, CampaignFilterDefinition>;
  legacyParams: Record<
    string,
    {
      field: string;
      operator: FilterOperator;
    }
  >;
  searchable: readonly string[];
  adminDefaultSort: { dbColumn: string; direction: SortDirection };
  storefrontDefaultSort: { dbColumn: string; direction: SortDirection };
  lifecycle: { tableOrAlias: string };
};

export type CampaignSortableInput = keyof typeof CAMPAIGN_QUERY_CONFIG.sortable;
export type CampaignFilterableField = keyof typeof CAMPAIGN_QUERY_CONFIG.filterable;
export type CampaignListMode = 'admin' | 'storefront';

/** Legacy snake_case sort fields accepted by campaign list endpoints. */
export const CAMPAIGN_SORT_FIELDS = [
  ...new Set(
    Object.values(CAMPAIGN_QUERY_CONFIG.sortable).map((entry) => entry.dbColumn),
  ),
] as Array<
  (typeof CAMPAIGN_QUERY_CONFIG.sortable)[CampaignSortableInput]['dbColumn']
>;

export const CAMPAIGN_SEARCH_COLUMNS = CAMPAIGN_QUERY_CONFIG.searchable.map(
  (field) => `mc.${field}` as const,
);

export const CAMPAIGN_LEGACY_FILTER_FIELDS = new Set<string>(
  Object.values(CAMPAIGN_QUERY_CONFIG.legacyParams).map((entry) => entry.field),
);

export function isCampaignSortableField(field: string): field is CampaignSortableInput {
  return field in CAMPAIGN_QUERY_CONFIG.sortable;
}

export function resolveCampaignSortDefinition(field: string): CampaignSortDefinition | null {
  if (!isCampaignSortableField(field)) {
    return null;
  }
  return CAMPAIGN_QUERY_CONFIG.sortable[field];
}

export function getCampaignSortDefinitionByColumn(
  dbColumn: string,
): CampaignSortDefinition | null {
  const match = Object.values(CAMPAIGN_QUERY_CONFIG.sortable).find(
    (entry) => entry.dbColumn === dbColumn,
  );
  return match ?? null;
}

export function isCampaignFilterableField(field: string): field is CampaignFilterableField {
  return field in CAMPAIGN_QUERY_CONFIG.filterable;
}

export function getCampaignFilterDefinition(
  field: string,
): CampaignFilterDefinition | null {
  if (!isCampaignFilterableField(field)) {
    return null;
  }
  return CAMPAIGN_QUERY_CONFIG.filterable[field];
}
