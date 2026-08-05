import { Injectable } from '@nestjs/common';
import {
  buildBrandCacheKey,
  buildCampaignCacheKey,
  buildCategoryCacheKey,
  buildHomeCacheKey,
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

  /** Removes all variant-specific cache entries for a canonical product. */
  invalidateProduct(
    tenantId: number,
    productSlug: string,
    brandSlug?: string,
  ): void {
    const slug = String(productSlug || '').trim().toLowerCase();
    if (!slug) return;

    if (brandSlug) {
      const brand = String(brandSlug).trim().toLowerCase();
      this.cache.deleteByPrefix(`${buildTenantScopedPrefix(tenantId)}:product:${brand}:${slug}:`);
      return;
    }

    // Legacy key cleanup during migration.
    const legacyBase = `${buildTenantScopedPrefix(tenantId)}:product:${slug}`;
    this.cache.delete(legacyBase);
    this.cache.deleteByPrefix(`${legacyBase}:sku:`);
  }

  invalidateTenant(tenantId: number): void {
    this.cache.deleteByPrefix(`${buildTenantScopedPrefix(tenantId)}:`);
  }

  invalidateAll(): void {
    this.cache.clear();
  }
}
