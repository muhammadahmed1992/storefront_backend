import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { tenantLocalStorage } from '@DataAccess/tenant-context/tenant-context';
import { buildHtmlCacheKey } from './cache/html-cache.keys';
import { resolveStorefrontRoute } from './routes/storefront-route.resolver';
import { HtmlCacheService } from './services/html-cache.service';
import { HtmlRenderingService } from './services/html-rendering.service';

export interface StorefrontHtmlDelivery {
  html: string;
  cacheHit: boolean;
  cacheKey: string;
  pathname: string;
}

@Injectable()
export class StorefrontHtmlService {
  private readonly logger = new Logger(StorefrontHtmlService.name);

  constructor(
    private readonly cache: HtmlCacheService,
    private readonly rendering: HtmlRenderingService,
  ) {}

  /**
   * Cache-first HTML delivery:
   * hit → return cached HTML
   * miss → load context → render → store → return
   */
  async getOrRender(
    pathname: string,
    tenantId: number,
    tenantDomain: string,
    query: Record<string, string | undefined> = {},
  ): Promise<StorefrontHtmlDelivery> {
    const route = resolveStorefrontRoute(pathname, query);

    if (!route.cacheable || !route.pageType) {
      throw new NotFoundException(`Path "${pathname}" is not a cacheable storefront HTML route`);
    }

    const cacheKey = buildHtmlCacheKey(tenantId, route);
    if (!cacheKey) {
      throw new NotFoundException(`Unable to build HTML cache key for "${pathname}"`);
    }

    const cachedHtml = this.cache.get(cacheKey);
    if (cachedHtml) {
      return {
        html: cachedHtml,
        cacheHit: true,
        cacheKey,
        pathname: route.pathname,
      };
    }

    const rendered = await this.rendering.render(route, tenantId, tenantDomain);
    this.cache.set(cacheKey, rendered.html);

    this.logger.debug(
      `HTML cache miss for ${cacheKey} — rendered ${rendered.pageType} page`,
    );

    return {
      html: rendered.html,
      cacheHit: false,
      cacheKey,
      pathname: route.pathname,
    };
  }

  /** Force regeneration — bypasses cache read, overwrites cache entry. */
  async regenerate(
    pathname: string,
    tenantId: number,
    tenantDomain: string,
    query: Record<string, string | undefined> = {},
  ): Promise<StorefrontHtmlDelivery> {
    const route = resolveStorefrontRoute(pathname, query);

    if (!route.cacheable || !route.pageType) {
      throw new NotFoundException(`Path "${pathname}" is not a cacheable storefront HTML route`);
    }

    const cacheKey = buildHtmlCacheKey(tenantId, route);
    if (!cacheKey) {
      throw new NotFoundException(`Unable to build HTML cache key for "${pathname}"`);
    }

    const rendered = await this.rendering.render(route, tenantId, tenantDomain);
    this.cache.set(cacheKey, rendered.html);

    return {
      html: rendered.html,
      cacheHit: false,
      cacheKey,
      pathname: route.pathname,
    };
  }

  getTenantContextFromRequest(): { tenantId: number; tenantDomain: string } {
    const store = tenantLocalStorage.getStore();
    if (!store?.id || !store.domainIdentifier) {
      throw new NotFoundException('Tenant context is required for storefront HTML generation');
    }
    return {
      tenantId: store.id,
      tenantDomain: store.domainIdentifier,
    };
  }
}
