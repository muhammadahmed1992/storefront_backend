export {
  buildProductDetailPath as productDetailPath,
  buildLegacyProductPath,
  buildProductDetailPath,
} from '../../../shared/routes/product-routes.contract';

export function slugifySegment(value: string): string {
  return String(value || '')
    .toLowerCase()
    .trim()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export function categoryListingPath(slug: string): string {
  return slug ? `/categories/${encodeURIComponent(slug)}` : '/categories';
}

export function brandListingPath(slug: string): string {
  return slug ? `/brands/${encodeURIComponent(slug)}` : '/brands';
}

export function campaignDetailPath(slug: string): string {
  return slug ? `/campaigns/${encodeURIComponent(slug)}` : '/campaigns';
}
