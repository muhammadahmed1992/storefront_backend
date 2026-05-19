import { SetMetadata } from '@nestjs/common';

export const ROLES_KEY = 'roles';

/**
 * @Roles() decorator - Specifies which roles can access a route
 * 
 * Usage:
 * @Roles('super_admin')
 * @Roles('super_admin', 'tenant_admin')
 * @Roles('customer')
 * 
 * Must be used with RolesGuard:
 * @UseGuards(JwtAuthGuard, RolesGuard)
 * @Roles('tenant_admin')
 * async createProduct() { ... }
 */
export const Roles = (...roles: string[]) => SetMetadata(ROLES_KEY, roles);
