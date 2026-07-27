import { tenantLocalStorage } from '@DataAccess/tenant-context/tenant-context';

/** Whether the current request tenant has a platform feature enabled. */
export function isTenantFeatureEnabled(slug: string): boolean {
  const store = tenantLocalStorage.getStore();
  return !!store?.enabledFeatureSlugs?.includes(slug);
}

export function isDiscountsEnabledForTenant(): boolean {
  return isTenantFeatureEnabled('discounts');
}
