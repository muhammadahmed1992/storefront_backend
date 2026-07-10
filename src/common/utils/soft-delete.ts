/**
 * Shared soft-delete query helpers for catalog tables (categories, brands, products).
 * Tenant lifecycle uses tenant-lifecycle.ts — do not mix concerns here.
 */

/** Column reference for deleted_at, optionally table-aliased (e.g. "p"). */
export function deletedAtColumn(tableOrAlias?: string): string {
  return tableOrAlias ? `${tableOrAlias}.deleted_at` : 'deleted_at';
}

/** Exclude soft-deleted rows from a Kysely query (select/update/delete builders). */
export function applyNotDeleted<T>(query: T, tableOrAlias?: string): T {
  return (query as { where: (col: string, op: 'is', val: null) => T }).where(
    deletedAtColumn(tableOrAlias),
    'is',
    null,
  );
}
