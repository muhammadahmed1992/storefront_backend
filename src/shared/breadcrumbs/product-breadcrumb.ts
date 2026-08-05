import { escapeHtml } from '@Common/utils/escape-html.util';

export interface CategoryBreadcrumbNode {
  name: string;
  slug: string;
}

export interface BreadcrumbItem {
  label: string;
  href: string | null;
  id?: string;
}

function enc(value: string): string {
  return encodeURIComponent(String(value));
}

function slugifyCategory(value: string): string {
  return String(value || '')
    .toLowerCase()
    .trim()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export function normalizeCategoryHierarchy(items: unknown): CategoryBreadcrumbNode[] {
  if (!Array.isArray(items)) return [];

  return items
    .map((item) => {
      if (!item || typeof item !== 'object') return null;
      const record = item as Record<string, unknown>;
      const name = String(record.name ?? record.label ?? '').trim();
      const slug = String(record.slug ?? '').trim();
      if (!name || !slug) return null;
      return { name, slug };
    })
    .filter((item): item is CategoryBreadcrumbNode => item != null);
}

export function resolveCategoryHierarchyFromProduct(
  product: Record<string, unknown> | null | undefined,
): CategoryBreadcrumbNode[] {
  if (!product) return [];

  const explicit = normalizeCategoryHierarchy(
    product.categoryHierarchy ?? product.category_hierarchy,
  );
  if (explicit.length) return explicit;

  const slug = String(product.categorySlug ?? product.category_slug ?? '').trim();
  const name = String(product.categoryName ?? product.category_name ?? '').trim();
  if (name) {
    const resolvedSlug = slug || slugifyCategory(name);
    if (resolvedSlug) return [{ name, slug: resolvedSlug }];
  }

  return [];
}

export function buildCategoryBreadcrumb(
  categoryHierarchy: CategoryBreadcrumbNode[] = [],
): BreadcrumbItem[] {
  const items: BreadcrumbItem[] = [{ label: 'Home', href: '/' }];

  for (const category of normalizeCategoryHierarchy(categoryHierarchy)) {
    items.push({
      label: category.name,
      href: `/categories/${enc(category.slug)}`,
    });
  }

  return items;
}

export function buildProductBreadcrumb(
  product: Record<string, unknown> | null | undefined,
): BreadcrumbItem[] {
  return buildCategoryBreadcrumb(resolveCategoryHierarchyFromProduct(product));
}

export function renderBreadcrumbsHtml(items: BreadcrumbItem[]): string {
  return items.map((item, i) => {
    const sep = i > 0 ? '<li><span class="px-1">/</span></li>' : '';
    const label = escapeHtml(String(item.label ?? ''));
    if (item.href) {
      return `${sep}<li><a href="${escapeHtml(item.href)}" data-spa>${label}</a></li>`;
    }
    const idAttr = item.id ? ` id="${escapeHtml(item.id)}"` : '';
    return `${sep}<li><span${idAttr}>${label}</span></li>`;
  }).join('');
}
