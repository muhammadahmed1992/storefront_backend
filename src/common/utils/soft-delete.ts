/**
 * Shared soft-delete query helpers for catalog tables (categories, brands, products).
 * Lifecycle filtering uses catalog-lifecycle.ts.
 */
import { applyCatalogLifecycleFilter } from './catalog-lifecycle';

/** Column reference for deleted_at, optionally table-aliased (e.g. "p"). */
export function deletedAtColumn(tableOrAlias?: string): string {
  return tableOrAlias ? `${tableOrAlias}.deleted_at` : 'deleted_at';
}

/** Exclude soft-deleted rows only (retains inactive records). */
export function applyNotDeleted<T>(query: T, tableOrAlias?: string): T {
  return (query as { where: (col: string, op: 'is', val: null) => T }).where(
    deletedAtColumn(tableOrAlias),
    'is',
    null,
  );
}

/** Active catalog rows: not archived; inactive excluded when entity supports is_active. */
export function applyCatalogActive<T>(
  query: T,
  tableOrAlias?: string,
  supportsInactive = true,
): T {
  return applyCatalogLifecycleFilter(query, 'active', {
    tableOrAlias,
    supportsInactive,
  });
}
