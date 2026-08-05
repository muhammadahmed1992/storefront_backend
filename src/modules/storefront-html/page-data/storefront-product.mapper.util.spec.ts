import { resolveCategorySlug } from './storefront-product.mapper.util';
import { slugifySegment } from '../utils/storefront-path.util';

describe('resolveCategorySlug', () => {
  it('prefers path fallback when provided', () => {
    expect(resolveCategorySlug({ category_slug: 'db-slug' }, 'path-slug')).toBe('path-slug');
  });

  it('uses canonical DB slug when available', () => {
    expect(resolveCategorySlug({ category_slug: 'skincare-essentials' })).toBe('skincare-essentials');
    expect(resolveCategorySlug({ categorySlug: 'custom-slug' })).toBe('custom-slug');
  });

  it('falls back to slugified category name when no DB slug exists', () => {
    expect(resolveCategorySlug({ category_name: 'Face & Body' })).toBe(
      slugifySegment('Face & Body'),
    );
  });

  it('returns empty string when no slug or name is available', () => {
    expect(resolveCategorySlug({})).toBe('');
  });
});
