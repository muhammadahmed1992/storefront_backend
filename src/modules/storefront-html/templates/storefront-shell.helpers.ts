import { escapeHtml } from '@Common/utils/escape-html.util';

/** Google Fonts — must match storefront_frontend/index.html exactly. */
const GOOGLE_FONTS_HREF =
  'https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Playfair+Display:wght@600;700&display=swap';

/**
 * Stylesheet links in canonical SPA order (Phase 13.1–13.4).
 * Loaded after fonts; no duplicate CSS files.
 */
export function renderStorefrontStylesheets(assetsBaseUrl: string): string {
  const assets = assetsBaseUrl.replace(/\/$/, '');

  return `
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link rel="stylesheet" href="${escapeHtml(GOOGLE_FONTS_HREF)}">
  <link rel="stylesheet" href="${assets}/styles/design-tokens.css">
  <link rel="stylesheet" href="${assets}/styles/tailwind.css">
  <link rel="stylesheet" href="${assets}/views/admin/styles/admin.css">
  <link rel="stylesheet" href="${assets}/styles/uikit-final.css">
  <link rel="stylesheet" href="${assets}/styles/token-bridge.css">
  <link rel="stylesheet" href="${assets}/styles/spa-pages.css">
  <link rel="stylesheet" href="${assets}/styles/visual-language-tokens.css">
  <link rel="stylesheet" href="${assets}/styles/visual-language.css">`;
}

/** SPA fallback path restore — matches index.html inline script. */
export const STOREFRONT_SPA_PATH_RESTORE_SCRIPT = `(function restoreSpaPathAfterFallback(){var url=new URL(window.location.href);var spaPath=url.searchParams.get('__spa_path');if(!spaPath)return;var spaQuery=url.searchParams.get('__spa_query')||'';var hash=url.searchParams.get('__spa_hash')||'';var cleanPath=spaPath.startsWith('/')?spaPath:'/'+spaPath;var next=cleanPath+(spaQuery?('?'+spaQuery):'')+(hash?('#'+hash):'');window.history.replaceState(window.history.state,'',next);})();`;

export interface StorefrontHeadOptions {
  seo: {
    title: string;
    description: string;
    canonicalUrl?: string;
    ogUrl?: string;
    ogTitle?: string;
    ogDescription?: string;
    ogImage?: string;
    jsonLd?: Record<string, unknown>;
  };
  assetsBaseUrl: string;
  apiBaseUrl: string;
  bootstrap: unknown;
  /** Additional inline scripts inserted before closing </head> (e.g. listing SSR guard). */
  extraHeadScripts?: string;
}

export function renderStorefrontHead(options: StorefrontHeadOptions): string {
  const { seo, apiBaseUrl, bootstrap, extraHeadScripts = '' } = options;
  const canonicalTag = seo.canonicalUrl
    ? `\n  <link rel="canonical" href="${escapeHtml(seo.canonicalUrl)}">`
    : '';
  const ogTags = seo.ogUrl ? `
  <meta property="og:type" content="website">
  <meta property="og:url" content="${escapeHtml(seo.ogUrl)}">
  ${seo.ogTitle ? `<meta property="og:title" content="${escapeHtml(seo.ogTitle)}">` : ''}
  ${seo.ogDescription ? `<meta property="og:description" content="${escapeHtml(seo.ogDescription)}">` : ''}
  ${seo.ogImage ? `<meta property="og:image" content="${escapeHtml(seo.ogImage)}">` : ''}` : '';
  const jsonLdTag = seo.jsonLd
    ? `\n  <script type="application/ld+json">${JSON.stringify(seo.jsonLd)}</script>`
    : '';

  return `<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <meta name="description" content="${escapeHtml(seo.description)}">
  <meta name="api-base-url" content="${escapeHtml(apiBaseUrl)}">
  <title>${escapeHtml(seo.title)}</title>${canonicalTag}${ogTags}${jsonLdTag}
  <script>${STOREFRONT_SPA_PATH_RESTORE_SCRIPT}</script>
${renderStorefrontStylesheets(options.assetsBaseUrl)}
  <script>window.__APP_CONFIG__={apiBaseUrl:${JSON.stringify(apiBaseUrl)}};</script>
  <script>window.__STOREFRONT_BOOTSTRAP__=${JSON.stringify(bootstrap)};</script>
  ${extraHeadScripts}
</head>`;
}

/** Shell slots above main outlet — header/announcement rendered client-side. */
export function renderStorefrontShellSlots(): string {
  return `<div id="spa-announcement-slot"></div>
<div id="spa-header-slot"></div>`;
}

/**
 * Premium footer HTML — mirrors storefront_frontend/ui/footer.js renderFooter().
 * Keep in sync when footer structure changes.
 */
export function renderStorefrontFooter(): string {
  return `
<footer class="shell-footer" id="spa-footer">
  <div class="shell-footer-main container">
    <div class="shell-footer-brand">
      <div class="shell-logo shell-logo--footer">
        <span class="shell-logo-mark" aria-hidden="true"></span>
        <span class="shell-logo-text">Store<span class="text-primary">Front</span></span>
      </div>
      <p class="shell-footer-tagline type-caption">Premium skincare &amp; beauty, curated for you.</p>
      <div class="shell-footer-social" aria-label="Social links">
        <a href="#" class="shell-footer-social-link" aria-label="Instagram"><span aria-hidden="true">IG</span></a>
        <a href="#" class="shell-footer-social-link" aria-label="Facebook"><span aria-hidden="true">FB</span></a>
        <a href="#" class="shell-footer-social-link" aria-label="YouTube"><span aria-hidden="true">YT</span></a>
      </div>
    </div>
    <nav class="shell-footer-nav" aria-label="Footer">
      <div class="shell-footer-col">
        <h6 class="shell-footer-heading type-label">Company</h6>
        <ul class="shell-footer-links">
          <li><a href="#">About Us</a></li>
          <li><a href="#">Investors</a></li>
          <li><a href="#">Careers</a></li>
          <li><a href="#">Blog &amp; News</a></li>
        </ul>
      </div>
      <div class="shell-footer-col">
        <h6 class="shell-footer-heading type-label">Shop</h6>
        <ul class="shell-footer-links">
          <li><a href="/products" data-spa>All products</a></li>
          <li><a href="/categories" data-spa>Categories</a></li>
          <li><a href="/brands" data-spa>Brands</a></li>
          <li><a href="/campaigns" data-spa>Campaigns</a></li>
        </ul>
      </div>
      <div class="shell-footer-col">
        <h6 class="shell-footer-heading type-label">Support</h6>
        <ul class="shell-footer-links">
          <li><a href="#">Contact us</a></li>
          <li><a href="#">Live chat</a></li>
          <li><a href="#">Shipping info</a></li>
          <li><a href="#">Track order</a></li>
        </ul>
      </div>
      <div class="shell-footer-col">
        <h6 class="shell-footer-heading type-label">Policies</h6>
        <ul class="shell-footer-links">
          <li><a href="#">Privacy policy</a></li>
          <li><a href="#">Terms of service</a></li>
          <li><a href="#">Refund policy</a></li>
          <li><a href="#">Safe purchase</a></li>
        </ul>
      </div>
    </nav>
    <div class="shell-footer-newsletter">
      <h6 class="shell-footer-heading type-label">Newsletter</h6>
      <p class="type-caption">Get updates on new arrivals and exclusive offers.</p>
      <form class="shell-footer-newsletter-form" aria-label="Newsletter signup">
        <input type="email" class="form-control" placeholder="Your email" autocomplete="email" disabled aria-disabled="true">
        <button type="button" class="btn btn-primary" disabled aria-disabled="true">Subscribe</button>
      </form>
      <p class="shell-footer-cms-note type-caption">Newsletter — CMS integration coming soon</p>
    </div>
  </div>
  <div class="shell-footer-bottom">
    <div class="container shell-footer-bottom-inner">
      <p class="shell-footer-copyright type-caption">&copy; 2026 StoreFront. All rights reserved.</p>
      <div class="shell-footer-meta">
        <button type="button" class="shell-footer-region-btn" disabled aria-disabled="true">Region &amp; currency — CMS</button>
        <div class="shell-footer-payments" aria-label="Accepted payment methods">
          <span class="shell-footer-payment-badge">Visa</span>
          <span class="shell-footer-payment-badge">MC</span>
          <span class="shell-footer-payment-badge">Amex</span>
        </div>
      </div>
    </div>
  </div>
</footer>`;
}

export function renderStorefrontBodyClose(assetsBaseUrl: string): string {
  const assets = assetsBaseUrl.replace(/\/$/, '');

  return `<cart-drawer></cart-drawer>
<toast-notification></toast-notification>
<script type="module" src="${assets}/config/app-config.js"></script>
<script type="module" src="${assets}/components/cart-drawer.js"></script>
<script type="module" src="${assets}/spa-app.js"></script>
</body>`;
}

export interface StorefrontDocumentOptions extends StorefrontHeadOptions {
  outletAttributes?: string;
  outletContent: string;
}

/** Full HTML document shell for SSR pages. */
export function renderStorefrontDocument(options: StorefrontDocumentOptions): string {
  const outletAttrs = options.outletAttributes ? ` ${options.outletAttributes}` : '';

  return `<!DOCTYPE html>
<html lang="en">
${renderStorefrontHead(options)}
<body class="bg-secondary">
${renderStorefrontShellSlots()}
<main id="spa-outlet" class="spa-outlet"${outletAttrs}>
${options.outletContent}
</main>
${renderStorefrontFooter()}
${renderStorefrontBodyClose(options.assetsBaseUrl)}
</html>`;
}
