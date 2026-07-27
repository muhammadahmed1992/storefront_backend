import { ExpressionBuilder, SelectQueryBuilder } from 'kysely';
import { DB } from '@DataAccess/database.types';

export const TENANT_LIFECYCLE_STATUSES = [
  'active',
  'suspended',
  'deleted',
  'all',
] as const;

export type TenantLifecycleStatus = (typeof TENANT_LIFECYCLE_STATUSES)[number];
export type TenantLifecycleFilter = Exclude<TenantLifecycleStatus, 'all'>;

export function getTenantLifecycleStatus(
  isActive: boolean | null,
  deletedAt: Date | string | null,
): TenantLifecycleFilter {
  if (deletedAt != null) {
    return 'deleted';
  }
  if (isActive) {
    return 'active';
  }
  return 'suspended';
}

/** Tenant may authenticate and resolve via domain middleware. */
export function isTenantOperational(
  isActive: boolean | null,
  deletedAt: Date | string | null,
): boolean {
  return deletedAt == null && isActive === true;
}

export function parseTenantLifecycleFilter(
  value?: string,
): TenantLifecycleStatus {
  if (value && TENANT_LIFECYCLE_STATUSES.includes(value as TenantLifecycleStatus)) {
    return value as TenantLifecycleStatus;
  }
  return 'active';
}

type TenantsQuery = SelectQueryBuilder<DB, 'tenants', any>;

export function applyTenantLifecycleFilter(
  query: TenantsQuery,
  status: TenantLifecycleStatus,
): TenantsQuery {
  if (status === 'all') {
    return query;
  }
  if (status === 'active') {
    return query
      .where('deleted_at', 'is', null)
      .where('is_active', '=', true);
  }
  if (status === 'suspended') {
    return query
      .where('deleted_at', 'is', null)
      .where('is_active', '=', false);
  }
  return query.where('deleted_at', 'is not', null);
}

export function applyOperationalTenantFilter(query: TenantsQuery): TenantsQuery {
  return query
    .where('deleted_at', 'is', null)
    .where('is_active', '=', true);
}

export function operationalTenantWhere(
  eb: ExpressionBuilder<DB, 'tenants'>,
) {
  return eb.and([
    eb('deleted_at', 'is', null),
    eb('is_active', '=', true),
  ]);
}
