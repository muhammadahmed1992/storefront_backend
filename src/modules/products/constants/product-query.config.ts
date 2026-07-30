import { FilterOperator, SortDirection } from '@Common/query/parsed-query.types';

export type ProductSortKind = 'column' | 'effectivePrice' | 'salesCount';
export type ProductFilterKind =
  | 'column'
  | 'effectivePriceMin'
  | 'effectivePriceMax'
  | 'purchasable'
  | 'onSale';

export interface ProductSortDefinition {
  dbColumn: string;
  kind: ProductSortKind;
}

export interface ProductFilterDefinition {
  kind: ProductFilterKind;
  column?: string;
  operator?: FilterOperator;
}

/** Single source of truth for product list query capabilities. */
export const PRODUCT_QUERY_CONFIG = {
  sortable: {
    createdAt: { dbColumn: 'created_at', kind: 'column' },
    updatedAt: { dbColumn: 'updated_at', kind: 'column' },
    name: { dbColumn: 'name', kind: 'column' },
    slug: { dbColumn: 'slug', kind: 'column' },
    price: { dbColumn: 'selling_price', kind: 'effectivePrice' },
    created_at: { dbColumn: 'created_at', kind: 'column' },
    updated_at: { dbColumn: 'updated_at', kind: 'column' },
    selling_price: { dbColumn: 'selling_price', kind: 'effectivePrice' },
    newest: { dbColumn: 'created_at', kind: 'column' },
    salesCount: { dbColumn: 'sales_count', kind: 'salesCount' },
    sales_count: { dbColumn: 'sales_count', kind: 'salesCount' },
  },
  filterable: {
    categoryId: { kind: 'column', column: 'p.category_id' },
    brandId: { kind: 'column', column: 'p.brand_id' },
    minPrice: { kind: 'effectivePriceMin', operator: 'gte' },
    maxPrice: { kind: 'effectivePriceMax', operator: 'lte' },
    purchasable: { kind: 'purchasable', operator: 'eq' },
    onSale: { kind: 'onSale', operator: 'eq' },
    name: { kind: 'column', column: 'p.name' },
    slug: { kind: 'column', column: 'p.slug' },
    isActive: { kind: 'column', column: 'p.is_active' },
  },
  searchable: ['name', 'slug', 'description'] as const,
  defaultSort: { dbColumn: 'created_at', direction: 'desc' as SortDirection },
  lifecycle: { tableOrAlias: 'p' as const },
} as const satisfies {
  sortable: Record<string, ProductSortDefinition>;
  filterable: Record<string, ProductFilterDefinition>;
  searchable: readonly string[];
  defaultSort: { dbColumn: string; direction: SortDirection };
  lifecycle: { tableOrAlias: string };
};

export type ProductSortableInput = keyof typeof PRODUCT_QUERY_CONFIG.sortable;
export type ProductFilterableField = keyof typeof PRODUCT_QUERY_CONFIG.filterable;

/** Legacy snake_case sort fields accepted by GET /products. */
export const PRODUCT_SORT_FIELDS = [
  ...new Set(
    Object.values(PRODUCT_QUERY_CONFIG.sortable).map((entry) => entry.dbColumn),
  ),
] as Array<
  (typeof PRODUCT_QUERY_CONFIG.sortable)[ProductSortableInput]['dbColumn']
>;

export const PRODUCT_SEARCH_COLUMNS = PRODUCT_QUERY_CONFIG.searchable.map(
  (field) => `p.${field}` as const,
);

export function isProductSortableField(field: string): field is ProductSortableInput {
  return field in PRODUCT_QUERY_CONFIG.sortable;
}

export function resolveProductSortDefinition(field: string): ProductSortDefinition | null {
  if (!isProductSortableField(field)) {
    return null;
  }
  return PRODUCT_QUERY_CONFIG.sortable[field];
}

export function getProductSortDefinitionByColumn(
  dbColumn: string,
): ProductSortDefinition | null {
  const match = Object.values(PRODUCT_QUERY_CONFIG.sortable).find(
    (entry) => entry.dbColumn === dbColumn,
  );
  return match ?? null;
}

export function isProductFilterableField(field: string): field is ProductFilterableField {
  return field in PRODUCT_QUERY_CONFIG.filterable;
}

export function getProductFilterDefinition(
  field: string,
): ProductFilterDefinition | null {
  if (!isProductFilterableField(field)) {
    return null;
  }
  return PRODUCT_QUERY_CONFIG.filterable[field];
}
