import fixtures from '../../../../storefront_shared/breadcrumbs/product-breadcrumb.fixtures.json';
import {
  buildCategoryBreadcrumb,
  buildProductBreadcrumb,
  normalizeCategoryHierarchy,
  resolveCategoryHierarchyFromProduct,
} from './product-breadcrumb';

describe('product-breadcrumb', () => {
  it('builds nested category breadcrumbs from hierarchy', () => {
    for (const fixture of fixtures.categoryHierarchies) {
      expect(buildCategoryBreadcrumb(fixture.hierarchy)).toEqual(fixture.expected);
    }
  });

  it('builds product breadcrumbs from taxonomy only', () => {
    for (const fixture of fixtures.products) {
      expect(buildProductBreadcrumb(fixture.product)).toEqual(fixture.expected);
    }
  });

  it('normalizes hierarchy arrays and ignores invalid nodes', () => {
    expect(normalizeCategoryHierarchy([
      { name: 'Electronics', slug: 'electronics' },
      { label: 'Bad', slug: '' },
      null,
    ])).toEqual([{ name: 'Electronics', slug: 'electronics' }]);
  });

  it('falls back to slugified category name when slug is missing', () => {
    expect(buildProductBreadcrumb({
      categoryName: 'Face & Body',
    })).toEqual([
      { label: 'Home', href: '/' },
      { label: 'Face & Body', href: '/categories/face-and-body' },
    ]);
  });

  it('falls back to primary category fields when hierarchy is absent', () => {
    expect(resolveCategoryHierarchyFromProduct({
      categoryName: 'Sound Systems',
      categorySlug: 'sound-systems',
    })).toEqual([{ name: 'Sound Systems', slug: 'sound-systems' }]);
  });
});
