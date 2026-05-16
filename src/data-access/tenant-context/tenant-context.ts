import { AsyncLocalStorage } from 'async_hooks';

export interface TenantContext {
  id: number;
  domainIdentifier: string;
  storageKey: string;
  featureFlags: Record<string, any>;
}

// Low-overhead execution storage wrapper to safely isolate concurrent async requests
export const tenantLocalStorage = new AsyncLocalStorage<TenantContext>();
