import { Logger } from '@nestjs/common';
import { Response } from 'express';
import { StorefrontHtmlDelivery } from '../storefront-html.service';

const logger = new Logger('SSR');

export function isStorefrontHtmlDebugEnabled(): boolean {
  return process.env.NODE_ENV !== 'production';
}

function pageTypeFromCacheKey(cacheKey: string): string {
  const match = cacheKey.match(/^tenant:\d+:([^:]+)/);
  return match ? match[1] : 'page';
}

function pageLabelFromCacheKey(cacheKey: string): string {
  return pageTypeFromCacheKey(cacheKey).toUpperCase();
}

function escapeHtmlAttr(value: string): string {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;');
}

/** Server log — visible in the Nest dev terminal. */
export function logStorefrontHtmlDebug(delivery: StorefrontHtmlDelivery): void {
  if (!isStorefrontHtmlDebugEnabled()) return;

  const page = pageLabelFromCacheKey(delivery.cacheKey);
  const cache = delivery.cacheHit ? 'HIT' : 'MISS';

  logger.log(
    `[SSR] ${page}\nCache: ${cache}\nKey: ${delivery.cacheKey}\nPath: ${delivery.pathname}`,
  );
}

/** Inject meta tags + window.__SSR_DEBUG__ before </head> (development only). */
export function applyStorefrontHtmlDebug(
  html: string,
  delivery: StorefrontHtmlDelivery,
): string {
  if (!isStorefrontHtmlDebugEnabled()) return html;

  const cache = delivery.cacheHit ? 'HIT' : 'MISS';
  const page = pageTypeFromCacheKey(delivery.cacheKey);
  const debugPayload = JSON.stringify({
    cache,
    cacheKey: delivery.cacheKey,
    pathname: delivery.pathname,
    page,
  });

  const snippet = `
  <meta name="x-storefront-cache" content="${cache}">
  <meta name="x-storefront-cache-key" content="${escapeHtmlAttr(delivery.cacheKey)}">
  <script>window.__SSR_DEBUG__=${debugPayload};</script>`;

  if (html.includes('</head>')) {
    return html.replace('</head>', `${snippet}\n</head>`);
  }

  return `${snippet}${html}`;
}

export function finalizeStorefrontHtmlDelivery(
  delivery: StorefrontHtmlDelivery,
): StorefrontHtmlDelivery {
  logStorefrontHtmlDebug(delivery);
  return {
    ...delivery,
    html: applyStorefrontHtmlDebug(delivery.html, delivery),
  };
}

export function sendStorefrontHtmlResponse(
  res: Response,
  delivery: StorefrontHtmlDelivery,
): void {
  const finalized = finalizeStorefrontHtmlDelivery(delivery);

  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('X-Storefront-Html-Cache', finalized.cacheHit ? 'HIT' : 'MISS');
  res.setHeader('X-Storefront-Html-Cache-Key', finalized.cacheKey);
  res.status(200).send(finalized.html);
}
