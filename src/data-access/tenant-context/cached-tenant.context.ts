/**
 * Full tenant context cached by domain — satisfies middleware, guards, and feature checks
 * from a single lookup without extra DB round-trips.
 */
export interface CachedTenantContext {
  id: number;
  name: string;
  domainIdentifier: string;
  storageKey: string;
  isActive: boolean;
  currencyCode: string;
  enabledFeatureSlugs: string[];
}

export function toTenantContextStore(tenant: CachedTenantContext) {
  return {
    id: tenant.id,
    domainIdentifier: tenant.domainIdentifier,
    storageKey: tenant.storageKey,
    currencyCode: tenant.currencyCode,
    enabledFeatureSlugs: tenant.enabledFeatureSlugs,
  };
}

export function toRequestTenant(tenant: CachedTenantContext) {
  return {
    id: tenant.id,
    name: tenant.name,
    domain_identifier: tenant.domainIdentifier,
    storage_key: tenant.storageKey,
    currency_code: tenant.currencyCode,
    enabled_feature_slugs: tenant.enabledFeatureSlugs,
  };
}
