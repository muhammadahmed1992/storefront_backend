import { CategoriesRepository } from './categories.repository';

export interface CategoryHierarchyNode {
  name: string;
  slug: string;
}

function slugifySegment(value: string): string {
  return String(value || '')
    .toLowerCase()
    .trim()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

/**
 * Walk parent_id links from leaf to root and return root-first hierarchy.
 */
export async function resolveCategoryAncestorHierarchy(
  repository: CategoriesRepository,
  categoryId: number | null | undefined,
): Promise<CategoryHierarchyNode[]> {
  if (!categoryId) return [];

  const chain: CategoryHierarchyNode[] = [];
  let currentId: number | null = categoryId;
  const visited = new Set<number>();

  while (currentId != null) {
    if (visited.has(currentId)) break;
    visited.add(currentId);

    const category = await repository.findById(currentId);
    if (!category) break;

    const slug = String(category.slug ?? slugifySegment(String(category.name ?? ''))).trim();
    const name = String(category.name ?? slug).trim();
    if (name && slug) {
      chain.unshift({ name, slug });
    }

    currentId = category.parent_id ?? (category as { parentId?: number | null }).parentId ?? null;
  }

  return chain;
}
