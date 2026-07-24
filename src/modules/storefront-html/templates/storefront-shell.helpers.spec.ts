import {
  renderStorefrontDocument,
  renderStorefrontStylesheets,
} from './storefront-shell.helpers';

describe('storefront-shell.helpers', () => {
  it('renders stylesheets in canonical SPA order', () => {
    const html = renderStorefrontStylesheets('http://localhost:8080');
    const tokensIdx = html.indexOf('design-tokens.css');
    const tailwindIdx = html.indexOf('tailwind.css');
    const bridgeIdx = html.indexOf('token-bridge.css');
    const spaIdx = html.indexOf('spa-pages.css');
    const vlIdx = html.indexOf('visual-language.css');
    const fontsIdx = html.indexOf('fonts.googleapis.com');

    expect(fontsIdx).toBeGreaterThan(-1);
    expect(tokensIdx).toBeLessThan(tailwindIdx);
    expect(tailwindIdx).toBeLessThan(bridgeIdx);
    expect(bridgeIdx).toBeLessThan(spaIdx);
    expect(spaIdx).toBeLessThan(vlIdx);
    expect(html.match(/design-tokens\.css/g)?.length).toBe(1);
  });

  it('renders shell slots and unified footer in document', () => {
    const doc = renderStorefrontDocument({
      seo: { title: 'Test', description: 'Desc' },
      assetsBaseUrl: 'http://localhost:8080',
      apiBaseUrl: 'http://localhost:3000',
      bootstrap: {},
      outletContent: '<p>Outlet</p>',
    });

    expect(doc).toContain('id="spa-announcement-slot"');
    expect(doc).toContain('id="spa-header-slot"');
    expect(doc).toContain('class="shell-footer"');
    expect(doc).toContain('restoreSpaPathAfterFallback');
    expect(doc).toContain('<p>Outlet</p>');
  });
});
