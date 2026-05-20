import {
  Injectable,
  CanActivate,
  ExecutionContext,
  ForbiddenException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ROLES_KEY } from '../decorators/roles.decorator';
import { RolesLookupService } from '../services/roles-lookup.service';
import { ROLE_SUPER_ADMIN } from '../constants/roles.constants';

/**
 * Resolves role from user_roles via RolesLookupService (no hardcoded ID map).
 */
@Injectable()
export class RolesGuard implements CanActivate {
  constructor(
    private reflector: Reflector,
    private readonly rolesLookup: RolesLookupService,
  ) {}

  canActivate(context: ExecutionContext): boolean {
    const requiredRoles = this.reflector.getAllAndOverride<string[]>(ROLES_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (!requiredRoles || requiredRoles.length === 0) {
      return true;
    }

    const request = context.switchToHttp().getRequest();
    const user = request.user;

    if (!user) {
      throw new ForbiddenException(
        'User context not found. Ensure JwtAuthGuard is applied before RolesGuard.',
      );
    }

    if (user.is_platform_admin) {
      request.user.role = ROLE_SUPER_ADMIN;
      if (!requiredRoles.includes(ROLE_SUPER_ADMIN)) {
        throw new ForbiddenException(
          `Access denied. Required role(s): ${requiredRoles.join(', ')}. Your role: ${ROLE_SUPER_ADMIN}`,
        );
      }
      return true;
    }

    const userRole = this.rolesLookup.getNameById(user.role_id);

    if (!userRole) {
      throw new ForbiddenException('Invalid user role.');
    }

    if (!requiredRoles.includes(userRole)) {
      throw new ForbiddenException(
        `Access denied. Required role(s): ${requiredRoles.join(', ')}. Your role: ${userRole}`,
      );
    }

    request.user.role = userRole;
    return true;
  }
}
