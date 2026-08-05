import { generateSlug } from '@Modules/products/utils/slug.util';

function buildPreviewCanonicalPath(brandSlug: string, productSlug: string): string {
  const brand = String(brandSlug || '').trim();
  const slug = String(productSlug || '').trim();
  if (!brand || !slug) return '/products';
  return `/${encodeURIComponent(brand)}/${encodeURIComponent(slug)}/preview`;
}

export interface CatalogSeoFields {
  metaTitle: string;
  metaDescription: string;
  keywords: string[];
  canonicalPath: string;
}

export function buildCatalogSeoFields(input: {
  productName: string;
  shortDescription: string;
  brandName: string;
  brandSlug: string;
  productSlug?: string;
  tags: string[];
}): CatalogSeoFields {
  const productSlug = input.productSlug ?? generateSlug(input.productName);
  const metaTitle = `${input.productName} — ${input.brandName}`;
  const metaDescription = input.shortDescription.slice(0, 160);
  const keywords = [
    input.brandName,
    ...input.tags,
    ...input.shortDescription.split(/\s+/).filter((word) => word.length > 3),
  ]
    .map((word) => word.trim())
    .filter(Boolean);

  return {
    metaTitle,
    metaDescription,
    keywords: [...new Set(keywords.map((k) => k.toLowerCase()))],
    canonicalPath: buildPreviewCanonicalPath(input.brandSlug, productSlug),
  };
}
