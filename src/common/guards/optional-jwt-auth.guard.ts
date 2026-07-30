import {
  Injectable,
  CanActivate,
  ExecutionContext,
  Inject,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Request } from 'express';
import { Kysely } from 'kysely';
import { DATABASE_CONNECTION } from '@DataAccess/database.constants';
import { DB } from '@DataAccess/database.types';
import { RolesLookupService } from '../services/roles-lookup.service';
import { ROLE_SUPER_ADMIN } from '../constants/roles.constants';
import { validateAuthenticatedSession } from '../utils/auth-session.util';

/**
 * Optional JWT Auth Guard
 * Attaches user to request if valid token exists, but allows request to proceed without authentication
 */
@Injectable()
export class OptionalJwtAuthGuard implements CanActivate {
  constructor(
    private readonly jwtService: JwtService,
    @Inject(DATABASE_CONNECTION) private readonly db: Kysely<DB>,
    private readonly rolesLookup: RolesLookupService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<Request>();
    const requestTenant = (request as any).tenant;

    const bearer = request.headers.authorization;
    const bearerToken =
      typeof bearer === 'string' && bearer.startsWith('Bearer ')
        ? bearer.slice(7).trim()
        : null;
    const token = bearerToken || request.cookies?.['auth_token'];

    // If no token, allow request but don't attach user
    if (!token) {
      return true;
    }

    try {
      const payload = await this.jwtService.verifyAsync(token);
      const sessionUser = await validateAuthenticatedSession(this.db, payload.sub);

      if (sessionUser.is_platform_admin) {
        (request as any).user = {
          id: sessionUser.id,
          email: sessionUser.email,
          role_id: sessionUser.role_id,
          role: ROLE_SUPER_ADMIN,
          is_platform_admin: true,
          tenant_id: null,
          enabled_features: payload.enabledFeatures || [],
        };
        return true;
      }

      if (
        requestTenant &&
        (payload.tenantId !== requestTenant.id ||
          sessionUser.tenant_id !== requestTenant.id)
      ) {
        // Invalid tenant - allow request but don't attach user
        return true;
      }

      const roleName = this.rolesLookup.getNameById(sessionUser.role_id);

      (request as any).user = {
        id: sessionUser.id,
        email: sessionUser.email,
        role_id: sessionUser.role_id,
        role: roleName ?? undefined,
        is_platform_admin: false,
        tenant_id: sessionUser.tenant_id,
        enabled_features: payload.enabledFeatures || [],
      };

      return true;
    } catch (error) {
      // Token invalid or expired - allow request but don't attach user
      return true;
    }
  }
}
