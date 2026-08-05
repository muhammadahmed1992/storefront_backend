import { HtmlCacheService } from './html-cache.service';
import { HtmlCacheInvalidationService } from './html-cache-invalidation.service';

describe('HtmlCacheInvalidationService', () => {
  it('invalidates tenant-scoped HTML entries', () => {
    const cache = new HtmlCacheService();
    const invalidation = new HtmlCacheInvalidationService(cache);

    cache.set('tenant:1:home', '<html>home</html>');
    cache.set('tenant:1:product:abc', '<html>product</html>');
    cache.set('tenant:2:home', '<html>other</html>');

    invalidation.invalidateProduct(1, 'abc');
    expect(cache.has('tenant:1:product:abc')).toBe(false);
    expect(cache.has('tenant:1:home')).toBe(true);

    invalidation.invalidateTenant(1);
    expect(cache.has('tenant:1:home')).toBe(false);
    expect(cache.has('tenant:2:home')).toBe(true);
  });

  it('invalidates all SKU-variant cache entries for a product', () => {
    const cache = new HtmlCacheService();
    const invalidation = new HtmlCacheInvalidationService(cache);

    cache.set('tenant:1:product:iphone-16', '<html>default</html>');
    cache.set('tenant:1:product:iphone-16:sku:abc', '<html>abc</html>');
    cache.set('tenant:1:product:iphone-16:sku:xyz', '<html>xyz</html>');
    cache.set('tenant:1:product:iphone-16-pro', '<html>other product</html>');

    invalidation.invalidateProduct(1, 'iphone-16');

    expect(cache.has('tenant:1:product:iphone-16')).toBe(false);
    expect(cache.has('tenant:1:product:iphone-16:sku:abc')).toBe(false);
    expect(cache.has('tenant:1:product:iphone-16:sku:xyz')).toBe(false);
    expect(cache.has('tenant:1:product:iphone-16-pro')).toBe(true);
  });
});
