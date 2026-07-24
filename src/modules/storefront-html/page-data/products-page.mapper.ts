import { slugifySegment } from '../utils/storefront-path.util';
import { CategoryFilterLink } from './category-page-data.types';
import { mapCategoryListingProduct } from './category-page.mapper';

export { mapCategoryListingProduct as mapProductsListingProduct };

export function mapProductsHubCategoryFilterLink(
  row: Record<string, unknown>,
): CategoryFilterLink {
  const name = String(row.name ?? '');
  const slug = String(row.slug ?? slugifySegment(name));
  return {
    id: Number(row.id),
    name,
    slug,
    href: `/products?category=${encodeURIComponent(slug)}`,
    active: false,
  };
}

export function mapProductsHubBrandFilterLink(
  row: Record<string, unknown>,
): CategoryFilterLink {
  const name = String(row.name ?? '');
  const slug = String(row.slug ?? slugifySegment(name));
  return {
    id: Number(row.id),
    name,
    slug,
    href: `/products?brand=${encodeURIComponent(slug)}`,
    active: false,
  };
}
