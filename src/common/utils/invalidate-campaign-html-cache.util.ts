import { HtmlCacheInvalidationService } from '@Modules/storefront-html/services/html-cache-invalidation.service';
import { CampaignsService } from '@Modules/campaigns/campaigns.service';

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
