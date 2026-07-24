import { Injectable, CanActivate, ExecutionContext, ForbiddenException, Logger } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { FEATURE_KEY } from '../decorators/require-feature.decorator';
import { tenantLocalStorage } from '@DataAccess/tenant-context/tenant-context';

/**
 * Uses tenant feature slugs preloaded in TenantContextMiddleware (tenant_features table).
 * tenants.feature_flags JSON is deprecated — not read here.
 */
@Injectable()
export class FeatureGuard implements CanActivate {
  private readonly logger = new Logger(FeatureGuard.name);

  constructor(private reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const requiredFeature = this.reflector.getAllAndOverride<string>(FEATURE_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (!requiredFeature) {
      return true;
    }

    const request = context.switchToHttp().getRequest();
    const user = request.user;

    if (user?.is_platform_admin) {
      return true;
    }

    const store = tenantLocalStorage.getStore();
    const enabledSlugs: string[] =
      store?.enabledFeatureSlugs ?? request.tenant?.enabled_feature_slugs ?? [];

    if (!enabledSlugs.length && !request.tenant) {
      throw new ForbiddenException('Tenant context not found.');
    }

    if (!enabledSlugs.includes(requiredFeature)) {
      const tenantId = store?.id ?? request.tenant?.id;
      this.logger.warn({
        event: 'feature_denied',
        feature: requiredFeature,
        tenantId: tenantId ?? null,
      });
      throw new ForbiddenException(
        `Feature "${requiredFeature}" is not enabled for this store. Contact support to enable it.`,
      );
    }

    return true;
  }
}
