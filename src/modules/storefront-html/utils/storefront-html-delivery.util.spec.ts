import {
  applyStorefrontHtmlDebug,
  isStorefrontHtmlDebugEnabled,
} from './storefront-html-delivery.util';
import { StorefrontHtmlDelivery } from '../storefront-html.service';

describe('storefront-html-delivery.util', () => {
  const originalEnv = process.env.NODE_ENV;

  afterEach(() => {
    process.env.NODE_ENV = originalEnv;
  });

  const delivery: StorefrontHtmlDelivery = {
    html: '<!DOCTYPE html><html><head><title>Test</title></head><body></body></html>',
    cacheHit: false,
    cacheKey: 'tenant:15:product:matte-sun-stick',
    pathname: '/product/matte-sun-stick',
  };

  it('is disabled in production', () => {
    process.env.NODE_ENV = 'production';
    expect(isStorefrontHtmlDebugEnabled()).toBe(false);
    expect(applyStorefrontHtmlDebug(delivery.html, delivery)).toBe(delivery.html);
  });

  it('injects debug meta and window.__SSR_DEBUG__ in development', () => {
    process.env.NODE_ENV = 'development';
    const html = applyStorefrontHtmlDebug(delivery.html, delivery);

    expect(html).toContain('<meta name="x-storefront-cache" content="MISS">');
    expect(html).toContain('name="x-storefront-cache-key" content="tenant:15:product:matte-sun-stick"');
    expect(html).toContain('window.__SSR_DEBUG__=');
    expect(html).toContain('"cache":"MISS"');
    expect(html).toContain('"page":"product"');
  });

  it('reports HIT when delivery was cached', () => {
    process.env.NODE_ENV = 'development';
    const html = applyStorefrontHtmlDebug(delivery.html, {
      ...delivery,
      cacheHit: true,
    });

    expect(html).toContain('<meta name="x-storefront-cache" content="HIT">');
    expect(html).toContain('"cache":"HIT"');
  });
});
