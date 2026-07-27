/**
 * Catalog entity lifecycle (categories, brands, products).
 * Tenants use tenant-lifecycle.ts — keep separate.
 */

export const CATALOG_LIFECYCLE_STATUSES = [
  'active',
  'inactive',
  'deleted',
  'all',
] as const;

export type CatalogLifecycleStatus = (typeof CATALOG_LIFECYCLE_STATUSES)[number];
export type CatalogLifecycleFilter = Exclude<CatalogLifecycleStatus, 'all'>;

export function getCatalogLifecycleStatus(
  isActive: boolean | null | undefined,
  deletedAt: Date | string | null,
  supportsInactive = true,
): CatalogLifecycleFilter {
  if (deletedAt != null) {
    return 'deleted';
  }
  if (supportsInactive && isActive === false) {
    return 'inactive';
  }
  return 'active';
}

export function parseCatalogLifecycleFilter(
  value?: string,
): CatalogLifecycleStatus {
  if (value && CATALOG_LIFECYCLE_STATUSES.includes(value as CatalogLifecycleStatus)) {
    return value as CatalogLifecycleStatus;
  }
  return 'active';
}

export interface CatalogLifecycleFilterOptions {
  tableOrAlias?: string;
  /** False for brands (no is_active column). */
  supportsInactive?: boolean;
}

type WhereCapable<T> = T & {
  where: (...args: unknown[]) => T;
};

function col(name: string, tableOrAlias?: string): string {
  return tableOrAlias ? `${tableOrAlias}.${name}` : name;
}

/** Apply lifecycle status filter to a Kysely query builder. */
export function applyCatalogLifecycleFilter<T>(
  query: T,
  status: CatalogLifecycleStatus,
  options: CatalogLifecycleFilterOptions = {},
): T {
  const { tableOrAlias, supportsInactive = true } = options;
  let q = query as WhereCapable<T>;

  if (status === 'all') {
    return query;
  }

  if (status === 'deleted') {
    return q.where(col('deleted_at', tableOrAlias), 'is not', null);
  }

  q = q.where(col('deleted_at', tableOrAlias), 'is', null) as WhereCapable<T>;

  if (status === 'active') {
    if (supportsInactive) {
      return q.where(col('is_active', tableOrAlias), '=', true);
    }
    return q;
  }

  if (!supportsInactive) {
    return q.where(col('id', tableOrAlias), '=', -1);
  }

  return q.where(col('is_active', tableOrAlias), '=', false);
}

export function toCatalogResponse<
  T extends { is_active?: boolean | null; deleted_at?: Date | string | null },
>(
  row: T,
  supportsInactive = true,
): T & { status: CatalogLifecycleFilter; deleted_at: Date | string | null } {
  return {
    ...row,
    deleted_at: row.deleted_at ?? null,
    status: getCatalogLifecycleStatus(row.is_active, row.deleted_at ?? null, supportsInactive),
  };
}
