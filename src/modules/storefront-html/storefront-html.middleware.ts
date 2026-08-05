import {
  Injectable,
  NestMiddleware,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Request, Response, NextFunction } from 'express';
import { tenantLocalStorage } from '@DataAccess/tenant-context/tenant-context';
import { isStorefrontHtmlRoute } from './routes/storefront-route.resolver';
import { StorefrontHtmlService } from './storefront-html.service';
import { ProductCanonicalRedirectService } from './services/product-canonical-redirect.service';
import { STOREFRONT_HTML_ENABLED_ENV } from './constants/storefront-html.constants';
import { sendStorefrontHtmlResponse } from './utils/storefront-html-delivery.util';

const ASSET_PATH_RE = /\.(json|js|mjs|cjs|css|png|jpe?g|gif|webp|svg|ico|woff2?|map|pdf|txt)$/i;

const SKIP_PREFIXES = ['/api', '/health', '/docs', '/uploads', '/system', '/tenant-test', '/dev'];

function tenantStoreFromRequest(req: Request) {
  const tenant = (req as Request & { tenant?: Record<string, unknown> }).tenant;
  if (!tenant?.id || !tenant.domain_identifier) {
    return null;
  }
  return {
    id: Number(tenant.id),
    domainIdentifier: String(tenant.domain_identifier),
    storageKey: String(tenant.storage_key ?? ''),
    currencyCode: String(tenant.currency_code ?? 'USD'),
    enabledFeatureSlugs: Array.isArray(tenant.enabled_feature_slugs)
      ? tenant.enabled_feature_slugs.map(String)
      : [],
  };
}

@Injectable()
export class StorefrontHtmlMiddleware implements NestMiddleware {
  private readonly enabled: boolean;

  constructor(
    private readonly storefrontHtml: StorefrontHtmlService,
    private readonly productRedirect: ProductCanonicalRedirectService,
    configService: ConfigService,
  ) {
    this.enabled = configService.get<string>(STOREFRONT_HTML_ENABLED_ENV, 'false') === 'true';
  }

  async use(req: Request, res: Response, next: NextFunction) {
    if (!this.enabled || req.method !== 'GET') {
      return next();
    }

    const pathname = (req.path || '/').split('?')[0] || '/';
    if (SKIP_PREFIXES.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`))) {
      return next();
    }
    if (ASSET_PATH_RE.test(pathname)) {
      return next();
    }
    if (!isStorefrontHtmlRoute(pathname)) {
      return next();
    }

    const tenantStore = tenantLocalStorage.getStore() ?? tenantStoreFromRequest(req);
    if (!tenantStore?.id || !tenantStore.domainIdentifier) {
      return next();
    }

    try {
      await tenantLocalStorage.run(tenantStore, async () => {
        const redirectTarget = await this.productRedirect.resolveRedirect(
          pathname,
          typeof req.query?.sku === 'string' ? { sku: req.query.sku } : {},
        );
        if (redirectTarget) {
          res.redirect(301, redirectTarget);
          return;
        }

        const result = await this.storefrontHtml.getOrRender(
          pathname,
          tenantStore.id,
          tenantStore.domainIdentifier,
          {},
        );

        sendStorefrontHtmlResponse(res, result);
      });
    } catch (error) {
      if (error instanceof NotFoundException) {
        return next();
      }
      return next(error);
    }
  }
}
