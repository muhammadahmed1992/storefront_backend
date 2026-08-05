import fixtures from '../../../../storefront_shared/routes/product-routes.fixtures.json';
import {
  buildCanonicalProductPath,
  buildLegacyProductPath,
  isCacheableProductPath,
  isCanonicalProductPath,
  isLegacyProductPath,
  parseProductPath,
} from './product-routes.contract';

describe('product-routes.contract', () => {
  it('builds canonical product paths with required variant SKU', () => {
    for (const fixture of fixtures.canonicalPaths) {
      expect(
        buildCanonicalProductPath(fixture.brand, fixture.slug, fixture.sku),
      ).toBe(fixture.href);
    }
    for (const fixture of fixtures.legacyPaths) {
      expect(buildLegacyProductPath(fixture.input)).toBe(fixture.href);
    }
  });

  it('parses canonical and legacy product pathnames', () => {
    for (const fixture of fixtures.parsePaths) {
      expect(parseProductPath(fixture.pathname)).toEqual(fixture.expected);
    }
  });

  it('detects cacheable product paths', () => {
    for (const path of fixtures.cacheableProductPaths) {
      expect(isCacheableProductPath(path)).toBe(true);
    }
    for (const path of fixtures.nonCacheableProductPaths) {
      expect(isCacheableProductPath(path)).toBe(false);
    }
  });

  it('distinguishes canonical vs legacy product paths', () => {
    expect(isCanonicalProductPath('/apple/iphone-16-pro/SKU-1')).toBe(true);
    expect(isCanonicalProductPath('/brands/apple/products/iphone-16-pro/SKU-1')).toBe(false);
    expect(isCanonicalProductPath('/product/acne-gel')).toBe(false);
    expect(isLegacyProductPath('/product/acne-gel')).toBe(true);
    expect(isLegacyProductPath('/apple/iphone-16-pro/SKU-1')).toBe(false);
    expect(isLegacyProductPath('/brands/apple/products/iphone-16-pro/SKU-1')).toBe(true);
  });
});
