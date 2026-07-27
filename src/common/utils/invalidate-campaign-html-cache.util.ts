import { HtmlCacheInvalidationService } from '@Modules/storefront-html/services/html-cache-invalidation.service';
import { CampaignsService } from '@Modules/campaigns/campaigns.service';
import { CategoriesService } from '@Modules/categories/categories.service';
import { BrandsService } from '@Modules/brands/brands.service';
import { ProductsService } from '@Modules/products/products.service';
import { invalidateHomepageHtmlCache } from './invalidate-homepage-cache.util';
import { invalidateTenantStorefrontHtmlCache } from './invalidate-tenant-storefront-html-cache.util';
import { invalidateCategoryHtmlCacheForCategoryId } from './invalidate-category-html-cache.util';
import { invalidateBrandHtmlCacheForBrandId } from './invalidate-brand-html-cache.util';
import { invalidateProductHtmlCache } from './invalidate-product-html-cache.util';

export function invalidateCampaignHtmlCache(
  invalidation: HtmlCacheInvalidationService | undefined,
  tenantId: number | undefined,
  slug: string | null | undefined,
): void {
  const normalized = String(slug ?? '').trim().toLowerCase();
  if (invalidation && tenantId && normalized) {
    invalidation.invalidateCampaign(tenantId, normalized);
  }
}

export interface CampaignStorefrontHtmlImpact {
  slug: string | null | undefined;
  targetType?: string | null;
  categoryIds?: number[];
  brandIds?: number[];
  productIds?: number[];
}

/** Invalidate SSR pages affected by a campaign mutation (single entry point). */
export async function invalidateCampaignStorefrontHtmlCache(
  invalidation: HtmlCacheInvalidationService | undefined,
  tenantId: number | undefined,
  campaign: CampaignStorefrontHtmlImpact,
  deps: {
    categoriesService?: CategoriesService;
    brandsService?: BrandsService;
    productsService?: ProductsService;
  } = {},
  options: { previousSlug?: string | null } = {},
): Promise<void> {
  if (!invalidation || !tenantId) return;

  const targetType = String(campaign.targetType ?? 'store').toLowerCase();
  if (targetType === 'store') {
    invalidateTenantStorefrontHtmlCache(invalidation, tenantId);
    return;
  }

  invalidateHomepageHtmlCache(invalidation, tenantId);
  invalidateCampaignHtmlCache(invalidation, tenantId, campaign.slug);
  if (options.previousSlug && options.previousSlug !== campaign.slug) {
    invalidateCampaignHtmlCache(invalidation, tenantId, options.previousSlug);
  }

  await Promise.all([
    ...(campaign.categoryIds ?? []).map((categoryId) =>
      invalidateCategoryHtmlCacheForCategoryId(
        invalidation,
        tenantId,
        deps.categoriesService,
        categoryId,
      ),
    ),
    ...(campaign.brandIds ?? []).map((brandId) =>
      invalidateBrandHtmlCacheForBrandId(
        invalidation,
        tenantId,
        deps.brandsService,
        brandId,
      ),
    ),
    ...(campaign.productIds ?? []).map(async (productId) => {
      if (!deps.productsService) return;
      try {
        const product = await deps.productsService.findOne(productId);
        invalidateProductHtmlCache(invalidation, tenantId, product?.slug);
      } catch {
        // Product removed — nothing to invalidate.
      }
    }),
  ]);
}

export async function invalidateCampaignHtmlCacheForProductImpact(
  invalidation: HtmlCacheInvalidationService | undefined,
  tenantId: number | undefined,
  campaignsService: CampaignsService | undefined,
  params: {
    categoryId?: number | null;
    brandId?: number | null;
    productId?: number | null;
    variantIds?: number[];
  },
): Promise<void> {
  if (!invalidation || !tenantId || !campaignsService) return;
  try {
    const slugs = await campaignsService.findActiveSlugsAffectedByProduct(params);
    for (const slug of slugs) {
      invalidateCampaignHtmlCache(invalidation, tenantId, slug);
    }
  } catch {
    // Best-effort scoped invalidation.
  }
}
