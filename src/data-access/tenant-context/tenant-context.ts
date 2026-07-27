import { AsyncLocalStorage } from 'async_hooks';

export interface TenantContextStore {
  id: number;
  domainIdentifier: string;
  storageKey: string;
  currencyCode: string;
  /** Enabled platform_features.slug values from tenant_features (not tenants.feature_flags JSON). */
  enabledFeatureSlugs: string[];
}

export const tenantLocalStorage = new AsyncLocalStorage<TenantContextStore>();
