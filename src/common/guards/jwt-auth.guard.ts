// src/common/guards/jwt-auth.guard.ts
import { Injectable, CanActivate, ExecutionContext, UnauthorizedException, ForbiddenException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Request } from 'express';

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(private readonly jwtService: JwtService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<Request>();
    const tenant = (request as any).tenant;

    const bearer = request.headers.authorization;
    const bearerToken =
      typeof bearer === 'string' && bearer.startsWith('Bearer ')
        ? bearer.slice(7).trim()
        : null;
    const token = bearerToken || request.cookies?.['auth_token'];

    if (!token) {
      throw new UnauthorizedException('Authentication credentials missing from secure state context.');
    }

    try {
      const payload = await this.jwtService.verifyAsync(token);
      
      console.log('[DEBUG] JwtAuthGuard - decoded JWT payload:', JSON.stringify(payload, null, 2));

      // Super admins don't need tenant context
      if (payload.isPlatformAdmin) {
        (request as any).user = {
          id: payload.sub,
          email: payload.email,
          role_id: payload.roleId,
          role: payload.roleName ?? 'super_admin',
          is_platform_admin: true,
          tenant_id: null,
          enabled_features: payload.enabledFeatures || [],
        };
        console.log('[DEBUG] JwtAuthGuard - Super admin user object:', (request as any).user);
        return true;
      }

      // Regular users need tenant context
      if (!tenant) {
        throw new UnauthorizedException('Tenant context must be established before executing authenticated queries.');
      }

      // Isolation cross-check: stop cross-tenant token reuse on another domain
      if (payload.tenantId !== tenant.id) {
        throw new ForbiddenException(
          'Token credentials are not valid for this storefront partition.',
        );
      }

      // Append verified payload data
      (request as any).user = {
        id: payload.sub,
        email: payload.email,
        role_id: payload.roleId,
        role: payload.roleName ?? undefined,
        is_platform_admin: payload.isPlatformAdmin || false,
        tenant_id: payload.tenantId,
        enabled_features: payload.enabledFeatures || [],
      };

      console.log('[DEBUG] JwtAuthGuard - Tenant admin user object:', (request as any).user);

      return true;
    } catch (error) {
      if (error instanceof ForbiddenException || error instanceof UnauthorizedException) {
        throw error;
      }
      throw new UnauthorizedException('Your storefront session signature is invalid or expired.');
    }
  }
}