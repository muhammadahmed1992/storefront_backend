import {
  buildProductHrefFromCatalog,
  resolveBrandSlug,
  resolveCategorySlug,
  resolveVariantSku,
} from './storefront-product.mapper.util';
import { slugifySegment } from '../utils/storefront-path.util';

describe('resolveCategorySlug', () => {
  it('prefers path fallback when provided', () => {
    expect(resolveCategorySlug({ category_slug: 'db-slug' }, 'path-slug')).toBe('path-slug');
  });

  it('uses canonical DB slug when available', () => {
    expect(resolveCategorySlug({ category_slug: 'skincare-essentials' })).toBe('skincare-essentials');
  });

  it('falls back to slugified category name when no DB slug exists', () => {
    expect(resolveCategorySlug({ category_name: 'Face & Body' })).toBe(
      slugifySegment('Face & Body'),
    );
  });
});

describe('canonical product href builders', () => {
  it('builds canonical href from catalog product with brand slug and default variant', () => {
    const href = buildProductHrefFromCatalog({
      slug: 'iphone-16-pro',
      brand_slug: 'apple',
      variants: [{ id: 1, sku: 'IPHONE-16-PRO--T19V28', isActive: true, stockQuantity: 5 }],
    });
    expect(href).toBe('/brands/apple/products/iphone-16-pro/IPHONE-16-PRO--T19V28');
  });

  it('falls back to slugified brand name when DB slug is missing', () => {
    expect(resolveBrandSlug({ brand_name: 'Apple Inc.' })).toBe('apple-inc');
  });

  it('requires variant SKU for catalog href', () => {
    expect(buildProductHrefFromCatalog({
      slug: 'iphone-16-pro',
      brand_slug: 'apple',
      variants: [],
    })).toBe('/products');
  });

  it('resolves default variant SKU for single-variant products', () => {
    const sku = resolveVariantSku({
      variants: [{ id: 2, sku: 'DOVE-BW-001', isActive: true, stockQuantity: 1 }],
    });
    expect(sku).toBe('DOVE-BW-001');
  });
});
