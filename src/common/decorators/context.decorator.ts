// src/common/decorators/context.decorator.ts
import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import { TenantContext, UserContext } from '../interfaces/request-context.interface';

/**
 * Custom decorator to extract the tenant execution context from the request.
 * This context is automatically injected by the TenantContextMiddleware.
 */
export const GetTenant = createParamDecorator(
  (data: unknown, ctx: ExecutionContext): TenantContext => {
    const request = ctx.switchToHttp().getRequest();
    return request.tenant;
  },
);

/**
 * Custom decorator to extract the authenticated user context from the request.
 * This context is automatically injected by the JwtAuthGuard.
 */
export const GetUser = createParamDecorator(
  (data: unknown, ctx: ExecutionContext): UserContext => {
    const request = ctx.switchToHttp().getRequest();
    return request.user;
  },
);