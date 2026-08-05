import { StorefrontPageType } from './storefront-page-type.enum';
import { isStorefrontHtmlRoute, resolveStorefrontRoute } from './storefront-route.resolver';

describe('storefront-route.resolver', () => {
  it('resolves cacheable browsing routes', () => {
    expect(resolveStorefrontRoute('/')).toEqual(
      expect.objectContaining({
        pageType: StorefrontPageType.HOME,
        cacheable: true,
      }),
    );

    expect(resolveStorefrontRoute('/products')).toEqual(
      expect.objectContaining({
        pageType: StorefrontPageType.PRODUCTS,
        cacheable: true,
      }),
    );

    expect(resolveStorefrontRoute('/categories/face-care')).toEqual(
      expect.objectContaining({
        pageType: StorefrontPageType.CATEGORY,
        params: { slug: 'face-care' },
        cacheable: true,
      }),
    );

    expect(resolveStorefrontRoute('/brands/dove')).toEqual(
      expect.objectContaining({
        pageType: StorefrontPageType.BRAND,
        params: { slug: 'dove' },
        cacheable: true,
      }),
    );

    expect(resolveStorefrontRoute('/campaigns/summer-sale')).toEqual(
      expect.objectContaining({
        pageType: StorefrontPageType.CAMPAIGN,
        params: { slug: 'summer-sale' },
        cacheable: true,
      }),
    );

    expect(resolveStorefrontRoute('/apple/iphone-16-pro/SKU-001')).toEqual(
      expect.objectContaining({
        pageType: StorefrontPageType.PRODUCT,
        params: {
          brandSlug: 'apple',
          productSlug: 'iphone-16-pro',
          variantSku: 'SKU-001',
          slug: 'iphone-16-pro',
        },
        cacheable: true,
      }),
    );

    expect(resolveStorefrontRoute('/brands/apple/products/iphone-16-pro/SKU-001')).toEqual(
      expect.objectContaining({
        pageType: StorefrontPageType.PRODUCT,
        params: {
          brandSlug: 'apple',
          productSlug: 'iphone-16-pro',
          variantSku: 'SKU-001',
          slug: 'iphone-16-pro',
        },
        cacheable: true,
      }),
    );

    expect(resolveStorefrontRoute('/skin-care/acne-gel')).toEqual(
      expect.objectContaining({
        pageType: StorefrontPageType.PRODUCT,
        params: {
          slug: 'acne-gel',
          categorySlug: 'skin-care',
          productSlug: 'acne-gel',
        },
        cacheable: true,
      }),
    );
  });

  it('marks dynamic commerce routes as SPA-only', () => {
    for (const path of ['/cart', '/checkout', '/login', '/admin']) {
      const route = resolveStorefrontRoute(path);
      expect(route.isDynamicSpaRoute).toBe(true);
      expect(route.cacheable).toBe(false);
      expect(isStorefrontHtmlRoute(path)).toBe(false);
    }
  });

  it('does not cache listing index routes except /products hub', () => {
    expect(resolveStorefrontRoute('/products')).toEqual(
      expect.objectContaining({
        pageType: StorefrontPageType.PRODUCTS,
        cacheable: true,
      }),
    );
    expect(isStorefrontHtmlRoute('/products')).toBe(true);

    for (const path of ['/categories', '/brands', '/campaigns']) {
      const route = resolveStorefrontRoute(path);
      expect(route.cacheable).toBe(false);
      expect(isStorefrontHtmlRoute(path)).toBe(false);
    }
  });
});
