export function slugifySegment(value: string): string {
  return String(value || '')
    .toLowerCase()
    .trim()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export function productDetailPath(categorySlug: string, productSlug: string): string {
  if (categorySlug && productSlug) {
    return `/${encodeURIComponent(categorySlug)}/${encodeURIComponent(productSlug)}`;
  }
  if (productSlug) {
    return `/product/${encodeURIComponent(productSlug)}`;
  }
  return '/products';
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
