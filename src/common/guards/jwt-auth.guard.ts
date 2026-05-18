// src/common/guards/jwt-auth.guard.ts
import { Injectable, CanActivate, ExecutionContext, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Request } from 'express';

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(private readonly jwtService: JwtService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<Request>();
    const tenant = (request as any).tenant;

    if (!tenant) {
      throw new UnauthorizedException('Tenant context must be established before executing authenticated queries.');
    }

    // Extract cookie seamlessly mapped out by express cookie-parser
    const token = request.cookies?.['auth_token'];

    if (!token) {
      throw new UnauthorizedException('Authentication credentials missing from secure state context.');
    }

    try {
      const payload = await this.jwtService.verifyAsync(token);

      // Isolation Cross-check: Stop cross-tenant token pollution attacks
      if (payload.tenantId !== tenant.id) {
        throw new UnauthorizedException('Token credentials are not valid for this storefront partition.');
      }

      // Append verified payload data
      (request as any).user = {
        id: payload.sub,
        email: payload.email,
        role_id: payload.roleId,
      };

      return true;
    } catch {
      throw new UnauthorizedException('Your storefront session signature is invalid or expired.');
    }
  }
}