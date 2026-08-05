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
    expect(buildProductCacheKey(7, 'apple', 'iphone-16-pro', 'SKU-001')).toBe(
      'tenant:7:product:apple:iphone-16-pro:sku:sku-001',
    );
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
        pathname: '/brands/apple/products/iphone-16-pro/SKU-001',
        pageType: StorefrontPageType.PRODUCT,
        params: {
          brandSlug: 'apple',
          productSlug: 'iphone-16-pro',
          variantSku: 'SKU-001',
        },
        cacheable: true,
        isDynamicSpaRoute: false,
      }),
    ).toBe('tenant:3:product:apple:iphone-16-pro:sku:sku-001');
  });
});
