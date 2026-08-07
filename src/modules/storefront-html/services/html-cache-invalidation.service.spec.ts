import { HtmlCacheService } from './html-cache.service';
import { HtmlCacheInvalidationService } from './html-cache-invalidation.service';

describe('HtmlCacheInvalidationService', () => {
  it('invalidates tenant-scoped HTML entries', () => {
    const cache = new HtmlCacheService();
    const invalidation = new HtmlCacheInvalidationService(cache);

    cache.set('tenant:1:home', '<html>home</html>');
    cache.set('tenant:1:product:apple:iphone-16:sku:abc', '<html>product</html>');
    cache.set('tenant:2:home', '<html>other</html>');

    invalidation.invalidateProduct(1, 'iphone-16', 'apple');
    expect(cache.has('tenant:1:product:apple:iphone-16:sku:abc')).toBe(false);
    expect(cache.has('tenant:1:home')).toBe(true);

    invalidation.invalidateTenant(1);
    expect(cache.has('tenant:1:home')).toBe(false);
    expect(cache.has('tenant:2:home')).toBe(true);
  });

  it('invalidates all SKU-variant cache entries for a canonical product', () => {
    const cache = new HtmlCacheService();
    const invalidation = new HtmlCacheInvalidationService(cache);

    cache.set('tenant:1:product:apple:iphone-16:sku:abc', '<html>abc</html>');
    cache.set('tenant:1:product:apple:iphone-16:sku:xyz', '<html>xyz</html>');
    cache.set('tenant:1:product:apple:iphone-16-pro:sku:abc', '<html>other product</html>');

    invalidation.invalidateProduct(1, 'iphone-16', 'apple');

    expect(cache.has('tenant:1:product:apple:iphone-16:sku:abc')).toBe(false);
    expect(cache.has('tenant:1:product:apple:iphone-16:sku:xyz')).toBe(false);
    expect(cache.has('tenant:1:product:apple:iphone-16-pro:sku:abc')).toBe(true);
  });
});
