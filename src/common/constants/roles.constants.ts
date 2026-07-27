/** Canonical platform role slugs stored in user_roles.name */
export const ROLE_SUPER_ADMIN = 'super_admin';
export const ROLE_TENANT_ADMIN = 'tenant_admin';
export const ROLE_CUSTOMER = 'customer';

export const PLATFORM_ROLES = [
  ROLE_SUPER_ADMIN,
  ROLE_TENANT_ADMIN,
  ROLE_CUSTOMER,
] as const;

export type PlatformRoleName = (typeof PLATFORM_ROLES)[number];
