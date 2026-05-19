import { Injectable, CanActivate, ExecutionContext, ForbiddenException, Inject } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Kysely } from 'kysely';
import { DATABASE_CONNECTION } from '@DataAccess/database.constants';
import { DB } from '@DataAccess/database.types';
import { FEATURE_KEY } from '../decorators/require-feature.decorator';

/**
 * FeatureGuard - Checks if tenant has required platform feature enabled
 * 
 * Usage:
 * @UseGuards(JwtAuthGuard, FeatureGuard)
 * @RequireFeature('discounts')
 * async createDiscount() { ... }
 */
@Injectable()
export class FeatureGuard implements CanActivate {
  constructor(
    private reflector: Reflector,
    @Inject(DATABASE_CONNECTION) private readonly db: Kysely<DB>,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    // Get required feature from @RequireFeature() decorator
    const requiredFeature = this.reflector.getAllAndOverride<string>(FEATURE_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    // If no feature specified, allow access
    if (!requiredFeature) {
      return true;
    }

    const request = context.switchToHttp().getRequest();
    const tenant = request.tenant;
    const user = request.user;

    if (!tenant) {
      throw new ForbiddenException('Tenant context not found.');
    }

    // Super admins bypass feature checks
    if (user?.is_platform_admin) {
      return true;
    }

    // Check if tenant has the feature enabled
    const tenantFeature = await this.db
      .selectFrom('tenant_features')
      .innerJoin('platform_features', 'platform_features.id', 'tenant_features.feature_id')
      .select(['tenant_features.is_enabled', 'platform_features.slug', 'platform_features.name'])
      .where('tenant_features.tenant_id', '=', tenant.id)
      .where('platform_features.slug', '=', requiredFeature)
      .where('platform_features.is_active', '=', true)
      .executeTakeFirst();

    if (!tenantFeature) {
      throw new ForbiddenException(
        `Feature "${requiredFeature}" is not available for this tenant. Please contact support to enable this feature.`
      );
    }

    if (!tenantFeature.is_enabled) {
      throw new ForbiddenException(
        `Feature "${tenantFeature.name}" is not enabled for your store. Please contact support to enable this feature.`
      );
    }

    return true;
  }
}
