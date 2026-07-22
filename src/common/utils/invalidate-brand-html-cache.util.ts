import { HtmlCacheInvalidationService } from '@Modules/storefront-html/services/html-cache-invalidation.service';
import { BrandsService } from '@Modules/brands/brands.service';

export function invalidateBrandHtmlCache(
  invalidation: HtmlCacheInvalidationService | undefined,
  tenantId: number | undefined,
  slug: string | null | undefined,
): void {
  const normalized = String(slug ?? '').trim().toLowerCase();
  if (invalidation && tenantId && normalized) {
    invalidation.invalidateBrand(tenantId, normalized);
  }
}

export async function invalidateBrandHtmlCacheForBrandId(
  invalidation: HtmlCacheInvalidationService | undefined,
  tenantId: number | undefined,
  brandsService: BrandsService | undefined,
  brandId: number | null | undefined,
): Promise<void> {
  if (!invalidation || !tenantId || !brandId || !brandsService) return;
  try {
    const brand = await brandsService.findOne(brandId, tenantId);
    invalidateBrandHtmlCache(invalidation, tenantId, brand?.slug);
  } catch {
    // Brand may have been removed — nothing to invalidate.
  }
}
