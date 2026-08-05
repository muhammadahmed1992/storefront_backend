import { Injectable } from '@nestjs/common';
import {
  buildBrandCacheKey,
  buildCampaignCacheKey,
  buildCategoryCacheKey,
  buildHomeCacheKey,
  buildProductCacheKey,
  buildProductsListingCacheKey,
  buildTenantScopedPrefix,
} from '../cache/html-cache.keys';
import { HtmlCacheService } from './html-cache.service';

/**
 * Explicit HTML cache invalidation API.
 * Home cache is wired from product/category/campaign CRUD (Phase 11.2).
 */
@Injectable()
export class HtmlCacheInvalidationService {
  constructor(private readonly cache: HtmlCacheService) {}

  invalidateHome(tenantId: number): void {
    this.cache.delete(buildHomeCacheKey(tenantId));
  }

  invalidateProductsListing(tenantId: number): void {
    this.cache.delete(buildProductsListingCacheKey(tenantId));
  }

  invalidateCategory(tenantId: number, slug: string): void {
    this.cache.delete(buildCategoryCacheKey(tenantId, slug));
  }

  invalidateBrand(tenantId: number, slug: string): void {
    this.cache.delete(buildBrandCacheKey(tenantId, slug));
  }

  invalidateCampaign(tenantId: number, slug: string): void {
    this.cache.delete(buildCampaignCacheKey(tenantId, slug));
  }

  /** Removes base product HTML and all variant-specific (`:sku:`) cache entries. */
  invalidateProduct(tenantId: number, slug: string): void {
    const baseKey = buildProductCacheKey(tenantId, slug);
    this.cache.delete(baseKey);
    this.cache.deleteByPrefix(`${baseKey}:sku:`);
  }

  invalidateTenant(tenantId: number): void {
    this.cache.deleteByPrefix(`${buildTenantScopedPrefix(tenantId)}:`);
  }

  invalidateAll(): void {
    this.cache.clear();
  }
}
