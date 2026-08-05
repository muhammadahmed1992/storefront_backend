const PLACEHOLDER_HOST = 'picsum.photos';

/** Deterministic placeholder used when the catalog has no product image URL. */
export function buildPlaceholderImageUrl(seed: string): string {
  const normalized = seed.trim().toLowerCase().replace(/[^a-z0-9-]+/g, '-');
  return `https://${PLACEHOLDER_HOST}/seed/${encodeURIComponent(normalized || 'product')}/800/800`;
}

export function resolveProductImages(
  catalogImages: string[],
  productSlug: string,
): string[] {
  const usable = catalogImages.filter((url) => url.trim().length > 0);
  if (usable.length) {
    return usable;
  }
  return [buildPlaceholderImageUrl(productSlug)];
}
