import {
  buildBrandCacheKey,
  buildCampaignCacheKey,
  buildCategoryCacheKey,
  buildHomeCacheKey,
  buildHtmlCacheKey,
  buildProductCacheKey,
  buildProductsListingCacheKey,
} from './html-cache.keys';
import { StorefrontPageType } from '../routes/storefront-page-type.enum';

describe('html-cache.keys', () => {
  it('builds tenant-scoped cache keys', () => {
    expect(buildHomeCacheKey(7)).toBe('tenant:7:home');
    expect(buildProductsListingCacheKey(7)).toBe('tenant:7:products');
    expect(buildCategoryCacheKey(7, 'Skincare')).toBe('tenant:7:category:skincare');
    expect(buildBrandCacheKey(7, 'Dove')).toBe('tenant:7:brand:dove');
    expect(buildCampaignCacheKey(7, 'Summer-Sale')).toBe('tenant:7:campaign:summer-sale');
    expect(buildProductCacheKey(7, 'Acne-Gel')).toBe('tenant:7:product:acne-gel');
    expect(buildProductCacheKey(7, 'Acne-Gel', 'SKU-001')).toBe('tenant:7:product:acne-gel:sku:sku-001');
  });

  it('builds cache keys from resolved routes', () => {
    expect(
      buildHtmlCacheKey(3, {
        pathname: '/',
        pageType: StorefrontPageType.HOME,
        params: {},
        cacheable: true,
        isDynamicSpaRoute: false,
      }),
    ).toBe('tenant:3:home');

    expect(
      buildHtmlCacheKey(3, {
        pathname: '/products',
        pageType: StorefrontPageType.PRODUCTS,
        params: {},
        cacheable: true,
        isDynamicSpaRoute: false,
      }),
    ).toBe('tenant:3:products');

    expect(
      buildHtmlCacheKey(3, {
        pathname: '/categories/face-care',
        pageType: StorefrontPageType.CATEGORY,
        params: { slug: 'face-care' },
        cacheable: true,
        isDynamicSpaRoute: false,
      }),
    ).toBe('tenant:3:category:face-care');
  });
});
