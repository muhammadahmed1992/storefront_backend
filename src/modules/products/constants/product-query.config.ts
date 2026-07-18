import { SortDirection } from '@Common/query/parsed-query.types';

/** Single source of truth for product list query capabilities. */
export const PRODUCT_QUERY_CONFIG = {
  sortable: {
    createdAt: 'created_at',
    updatedAt: 'updated_at',
    name: 'name',
    slug: 'slug',
    price: 'selling_price',
    created_at: 'created_at',
    updated_at: 'updated_at',
    selling_price: 'selling_price',
  },
  filterable: {
    categoryId: { kind: 'column' as const, column: 'p.category_id' },
    brandId: { kind: 'column' as const, column: 'p.brand_id' },
    minPrice: { kind: 'effectivePriceMin' as const },
    maxPrice: { kind: 'effectivePriceMax' as const },
    purchasable: { kind: 'purchasable' as const },
    name: { kind: 'column' as const, column: 'p.name' },
    slug: { kind: 'column' as const, column: 'p.slug' },
    isActive: { kind: 'column' as const, column: 'p.is_active' },
  },
  searchable: ['name', 'slug', 'description'] as const,
  defaultSort: { field: 'created_at', direction: 'desc' as SortDirection },
} as const;

export type ProductSortableInput = keyof typeof PRODUCT_QUERY_CONFIG.sortable;
export type ProductFilterableField = keyof typeof PRODUCT_QUERY_CONFIG.filterable;

/** Legacy snake_case sort fields accepted by GET /products. */
export const PRODUCT_SORT_FIELDS = [
  'name',
  'created_at',
  'updated_at',
  'slug',
  'selling_price',
] as const;

export const PRODUCT_SEARCH_COLUMNS = PRODUCT_QUERY_CONFIG.searchable.map(
  (field) => `p.${field}` as const,
);

export function isProductSortableField(field: string): field is ProductSortableInput {
  return field in PRODUCT_QUERY_CONFIG.sortable;
}

export function resolveProductSortColumn(field: string): string | null {
  if (!isProductSortableField(field)) {
    return null;
  }
  return PRODUCT_QUERY_CONFIG.sortable[field];
}

export function isProductFilterableField(field: string): field is ProductFilterableField {
  return field in PRODUCT_QUERY_CONFIG.filterable;
}
