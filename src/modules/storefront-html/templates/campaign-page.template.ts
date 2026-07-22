import { Injectable } from '@nestjs/common';
import { escapeHtml } from '@Common/utils/escape-html.util';
import { campaignDetailPath } from '../utils/storefront-path.util';
import {
  CampaignListingProductCard,
  CampaignPageData,
} from '../page-data/campaign-page-data.types';
import { mapCampaignMembershipHint } from '../page-data/campaign-page.mapper';

@Injectable()
export class CampaignPageTemplate {
  render(data: CampaignPageData): string {
    const { seo, assetsBaseUrl, apiBaseUrl, bootstrap, campaignSlug } = data;
    const assets = assetsBaseUrl.replace(/\/$/, '');

    return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <meta name="description" content="${escapeHtml(seo.description)}">
  <meta name="api-base-url" content="${escapeHtml(apiBaseUrl)}">
  <title>${escapeHtml(seo.title)}</title>
  <link rel="stylesheet" href="${assets}/styles/tailwind.css">
  <link rel="stylesheet" href="${assets}/views/admin/styles/admin.css">
  <link rel="stylesheet" href="${assets}/styles/uikit-final.css">
  <link rel="stylesheet" href="${assets}/styles/spa-pages.css">
  <script>window.__APP_CONFIG__={apiBaseUrl:${JSON.stringify(apiBaseUrl)}};</script>
  <script>window.__STOREFRONT_BOOTSTRAP__=${JSON.stringify(bootstrap)};</script>
</head>
<body class="bg-secondary">
<div id="spa-header-slot"></div>
<main id="spa-outlet" class="spa-outlet" data-storefront-ssr="campaign" data-campaign-slug="${escapeHtml(campaignSlug)}">
${this.renderOutlet(data)}
</main>
${this.renderFooter()}
<cart-drawer></cart-drawer>
<toast-notification></toast-notification>
<script type="module" src="${assets}/config/app-config.js"></script>
<script type="module" src="${assets}/components/cart-drawer.js"></script>
<script type="module" src="${assets}/spa-app.js"></script>
</body>
</html>`;
  }

  private renderOutlet(data: CampaignPageData): string {
    const membershipHint = mapCampaignMembershipHint(
      data.bootstrap.campaign as Record<string, unknown>,
      data.tenantSettings.currencyCode,
    );

    return `
<section class="bg-neutral-100 py-4">
  <div class="container">
    <ul class="d-flex links-color-secondary text-secondary gap-1 flex-wrap mb-0">
      <li><a href="/" data-spa>Home</a></li>
      <li><span class="px-1">/</span><a href="/campaigns" data-spa>Campaigns</a></li>
      <li><span class="px-1">/</span><span id="campaignBread">${escapeHtml(data.campaignTitle)}</span></li>
    </ul>
  </div>
</section>
<section class="py-8">
  <div class="container" id="campaignDetailRoot">
    <header class="mb-6">
      ${data.bannerUrl ? `<img src="${escapeHtml(data.bannerUrl)}" alt="" class="w-100% rounded mb-4" style="max-height:280px;object-fit:cover;">` : ''}
      <p class="text-primary mb-1" style="font-size:14px;font-weight:600;">${escapeHtml(data.discountLabel)}</p>
      <h1 class="text-3xl mb-2">${escapeHtml(data.campaignTitle)}</h1>
      ${data.campaignDescription ? `<p class="text-secondary mb-3">${escapeHtml(data.campaignDescription)}</p>` : ''}
      ${data.periodLabel ? `<p class="text-secondary mb-1" style="font-size:13px;">${escapeHtml(data.periodLabel)}</p>` : ''}
      ${data.endsLabel ? `<p class="text-secondary mb-0" style="font-size:13px;">${escapeHtml(data.endsLabel)}</p>` : ''}
    </header>
    <div id="campaignProductsGrid" class="row row-cols-2 lg:row-cols-3 gap-rows-8 max-sm:gap-1">
      ${this.renderProductGrid(data.products, membershipHint)}
    </div>
    <div class="d-flex my-4" id="campaignPagination">${this.renderPagination(data)}</div>
  </div>
</section>`;
  }

  private renderProductGrid(products: CampaignListingProductCard[], membershipHint: string): string {
    if (!products.length) {
      return `<div class="col-12 text-secondary py-6 text-center">No eligible products for this campaign.</div>`;
    }
    return products
      .map((p) => `<div class="col">${this.renderProductCard(p, membershipHint)}</div>`)
      .join('');
  }

  private renderProductCard(p: CampaignListingProductCard, membershipHint: string): string {
    const badge = p.showDiscount
      ? `<span class="badge badge-red" style="position:absolute;top:8px;left:8px;z-index:1;">-${p.discountPercent}%</span>`
      : '';
    const pricing = p.mrpFormatted
      ? `<del class="text-secondary mr-2">${escapeHtml(p.mrpFormatted)}</del><strong class="text-lg text-primary">${escapeHtml(p.priceFormatted)}</strong>`
      : `<strong class="text-lg text-primary">${escapeHtml(p.priceFormatted)}</strong>`;
    const itemId = p.variantId ? `${p.id}-v${p.variantId}` : String(p.id);
    const disabled = !p.isPurchasable ? 'disabled style="opacity:.5"' : '';
    const membership = membershipHint
      ? `<span class="text-secondary" style="font-size:12px;">${escapeHtml(membershipHint)}</span>`
      : '';

    return `
<figure class="relative">
  <a href="${escapeHtml(p.href)}" class="d-block overflow-hidden rounded bg-neutral-200 h-80 max-sm:h-60" data-spa style="position:relative;">
    ${badge}
    <img src="${escapeHtml(p.imageUrl)}" class="w-full h-full" style="object-fit:contain;" alt="${escapeHtml(p.name)}" loading="lazy">
  </a>
  <figcaption class="py-3 d-grid gap-1">
    <p class="mb-1 overflow-hidden" style="height:40px;">
      <a href="${escapeHtml(p.href)}" class="text-initial hover:text-primary text-decoration-none" style="font-size:13px;" data-spa>${escapeHtml(p.name)}</a>
    </p>
    ${membership}
    <p class="mb-2">${pricing}</p>
    <button class="btn btn-neutral lg:w-full add-to-cart-btn"
      data-id="${p.id}" data-item-id="${escapeHtml(itemId)}"
      data-name="${escapeHtml(p.name)}"
      data-price="${p.price}" data-img="${escapeHtml(p.imageUrl)}"
      ${disabled}>
      Add to cart
    </button>
  </figcaption>
</figure>`;
  }

  private renderPagination(data: CampaignPageData): string {
    const pagination = data.pagination;
    if (!pagination || pagination.totalPages <= 1) {
      return pagination
        ? `<span class="text-secondary" style="font-size:13px;">${pagination.total || 0} items</span>`
        : '';
    }

    const { page, totalPages, total } = pagination;
    const basePath = campaignDetailPath(data.campaignSlug);
    const pages: number[] = [];
    const windowSize = 5;
    let start = Math.max(1, page - Math.floor(windowSize / 2));
    let end = Math.min(totalPages, start + windowSize - 1);
    start = Math.max(1, end - windowSize + 1);
    for (let i = start; i <= end; i += 1) pages.push(i);

    const pageLinks = pages.map((n) => {
      const href = n === 1 ? basePath : `${basePath}?page=${n}`;
      return `<a href="${escapeHtml(href)}" class="btn min-w-10 btn-default ${n === page ? 'bg-neutral-300' : ''}" data-spa>${n}</a>`;
    }).join('');

    const prevHref = page > 1 ? (page === 2 ? basePath : `${basePath}?page=${page - 1}`) : basePath;
    const nextHref = `${basePath}?page=${Math.min(totalPages, page + 1)}`;

    return `
<div class="d-flex align-items-center gap-3 w-100 flex-wrap pagination-controls">
  <a href="${escapeHtml(prevHref)}" class="btn btn-default ${page <= 1 ? 'disabled' : ''}" data-spa ${page <= 1 ? 'aria-disabled="true" style="opacity:.4;pointer-events:none"' : ''}>Prev</a>
  <nav class="d-flex gap-1 flex-wrap">${pageLinks}</nav>
  <span class="text-secondary" style="font-size:13px;">Page ${page} of ${totalPages} (${total} items)</span>
  <a href="${escapeHtml(nextHref)}" class="btn btn-default ${page >= totalPages ? 'disabled' : ''}" data-spa ${page >= totalPages ? 'aria-disabled="true" style="opacity:.4;pointer-events:none"' : ''}>Next</a>
</div>`;
  }

  private renderFooter(): string {
    return `
<footer class="bg-dark text-white py-8 mt-8">
  <div class="container text-center">
    <p class="mb-0" style="font-size:14px;">&copy; StoreFront. All rights reserved.</p>
  </div>
</footer>`;
  }
}
