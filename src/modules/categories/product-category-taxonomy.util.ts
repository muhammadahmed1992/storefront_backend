import { CategoriesService } from './categories.service';
import { CategoryHierarchyNode } from './category-hierarchy.util';

type ProductWithCategoryHierarchy<T> = T & {
  categoryHierarchy: CategoryHierarchyNode[];
  category_hierarchy: CategoryHierarchyNode[];
};

/**
 * Attach categoryHierarchy to a product record when missing.
 * Used by product API and SSR loaders so breadcrumbs share one taxonomy source.
 */
export async function enrichProductCategoryTaxonomy<T extends Record<string, unknown>>(
  categoriesService: CategoriesService,
  product: T,
): Promise<T | ProductWithCategoryHierarchy<T>> {
  const existing = product.categoryHierarchy ?? product.category_hierarchy;
  if (Array.isArray(existing) && existing.length > 0) {
    return product;
  }

  const categoryId = Number(product.categoryId ?? product.category_id ?? 0) || null;
  if (!categoryId) {
    return product;
  }

  const categoryHierarchy = await categoriesService.resolveAncestorHierarchy(categoryId);
  return {
    ...product,
    categoryHierarchy,
    category_hierarchy: categoryHierarchy,
  };
}
