import { Injectable, CanActivate, ExecutionContext, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ROLES_KEY } from '../decorators/roles.decorator';

/**
 * RolesGuard - Checks if authenticated user has required role(s)
 * 
 * Usage:
 * @UseGuards(JwtAuthGuard, RolesGuard)
 * @Roles('super_admin', 'tenant_admin')
 * async someMethod() { ... }
 */
@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    // Get required roles from @Roles() decorator
    const requiredRoles = this.reflector.getAllAndOverride<string[]>(ROLES_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    // If no roles specified, allow access
    if (!requiredRoles || requiredRoles.length === 0) {
      return true;
    }

    const request = context.switchToHttp().getRequest();
    const user = request.user;

    if (!user) {
      throw new ForbiddenException('User context not found. Ensure JwtAuthGuard is applied before RolesGuard.');
    }

    // Get user's role from database (role_id maps to user_roles table)
    // For now, we'll use a simple mapping based on role_id
    const roleMap: Record<number, string> = {
      1: 'super_admin',
      2: 'tenant_admin',
      3: 'customer',
    };

    const userRole = roleMap[user.role_id];

    if (!userRole) {
      throw new ForbiddenException('Invalid user role.');
    }

    // Check if user has any of the required roles
    const hasRole = requiredRoles.includes(userRole);

    if (!hasRole) {
      throw new ForbiddenException(
        `Access denied. Required role(s): ${requiredRoles.join(', ')}. Your role: ${userRole}`
      );
    }

    // Attach role to request for later use
    request.user.role = userRole;

    return true;
  }
}
