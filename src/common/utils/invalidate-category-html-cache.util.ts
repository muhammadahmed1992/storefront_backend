import { HtmlCacheInvalidationService } from '@Modules/storefront-html/services/html-cache-invalidation.service';
import { CategoriesService } from '@Modules/categories/categories.service';

export function invalidateCategoryHtmlCache(
  invalidation: HtmlCacheInvalidationService | undefined,
  tenantId: number | undefined,
  slug: string | null | undefined,
): void {
  const normalized = String(slug ?? '').trim().toLowerCase();
  if (invalidation && tenantId && normalized) {
    invalidation.invalidateCategory(tenantId, normalized);
  }
}

export async function invalidateCategoryHtmlCacheForCategoryId(
  invalidation: HtmlCacheInvalidationService | undefined,
  tenantId: number | undefined,
  categoriesService: CategoriesService | undefined,
  categoryId: number | null | undefined,
): Promise<void> {
  if (!invalidation || !tenantId || !categoryId || !categoriesService) return;
  try {
    const category = await categoriesService.findOne(categoryId, tenantId);
    invalidateCategoryHtmlCache(invalidation, tenantId, category?.slug);
  } catch {
    // Category may have been removed — nothing to invalidate.
  }
}
