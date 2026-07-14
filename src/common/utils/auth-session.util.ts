import { UnauthorizedException } from '@nestjs/common';
import { Kysely } from 'kysely';
import { DB } from '@DataAccess/database.types';
import { isTenantOperational } from './tenant-lifecycle';

export const AUTHENTICATION_FAILED_MESSAGE = 'Authentication failed.';
export const INVALID_CREDENTIALS_MESSAGE = 'Invalid credentials.';

export type ValidatedAuthSession = {
  id: number;
  email: string;
  first_name: string | null;
  last_name: string | null;
  role_id: number;
  is_active: boolean;
  is_platform_admin: boolean;
  tenant_id: number | null;
};

/**
 * Revalidates an authenticated session against the database.
 * Platform admins skip tenant lifecycle checks.
 */
export async function validateAuthenticatedSession(
  db: Kysely<DB>,
  userId: number,
): Promise<ValidatedAuthSession> {
  const user = await db
    .selectFrom('users')
    .select([
      'id',
      'email',
      'first_name',
      'last_name',
      'role_id',
      'is_active',
      'is_platform_admin',
      'tenant_id',
    ])
    .where('id', '=', userId)
    .executeTakeFirst();

  if (!user || !user.is_active) {
    throw new UnauthorizedException(AUTHENTICATION_FAILED_MESSAGE);
  }

  if (!user.is_platform_admin && user.tenant_id != null) {
    const tenant = await db
      .selectFrom('tenants')
      .select(['is_active', 'deleted_at'])
      .where('id', '=', user.tenant_id)
      .executeTakeFirst();

    if (!tenant || !isTenantOperational(tenant.is_active, tenant.deleted_at)) {
      throw new UnauthorizedException(AUTHENTICATION_FAILED_MESSAGE);
    }
  }

  return {
    id: user.id,
    email: user.email,
    first_name: user.first_name,
    last_name: user.last_name,
    role_id: user.role_id,
    is_active: user.is_active === true,
    is_platform_admin: !!user.is_platform_admin,
    tenant_id: user.tenant_id,
  };
}
