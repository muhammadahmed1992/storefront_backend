import { applyDecorators, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../guards/jwt-auth.guard';
import { RolesGuard } from '../guards/roles.guard';
import { Roles } from './roles.decorator';
import { ROLE_SUPER_ADMIN, ROLE_TENANT_ADMIN } from '../constants/roles.constants';

/** JWT required; role must be tenant_admin or super_admin. */
export function TenantAdminAuth() {
  return applyDecorators(
    UseGuards(JwtAuthGuard, RolesGuard),
    Roles(ROLE_TENANT_ADMIN, ROLE_SUPER_ADMIN),
  );
}
