import fixtures from '../../../../storefront_shared/routes/product-routes.fixtures.json';
import {
  buildLegacyProductPath,
  buildProductDetailPath,
  isCacheableProductPath,
  parseProductPath,
} from './product-routes.contract';

describe('product-routes.contract', () => {
  it('builds canonical and legacy product paths', () => {
    for (const fixture of fixtures.buildPaths) {
      expect(buildProductDetailPath(fixture.category, fixture.slug, fixture.query ?? {})).toBe(fixture.href);
    }
    for (const fixture of fixtures.legacyPaths) {
      expect(buildLegacyProductPath(fixture.input)).toBe(fixture.href);
    }
  });

  it('parses product pathnames', () => {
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
});
