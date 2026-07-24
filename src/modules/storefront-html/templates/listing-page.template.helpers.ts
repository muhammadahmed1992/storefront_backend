import { escapeHtml } from '@Common/utils/escape-html.util';
import {
  LISTING_SSR_GUARD_APPLY_SCRIPT,
  LISTING_SSR_GUARD_DETECT_SCRIPT,
} from '../utils/listing-ssr-guard.script';
import { ListingCampaignBanner, ListingPagination } from '../page-data/listing-page-data.loader.helpers';

export interface ListingPageShellOptions {
  seo: { title: string; description: string };
  assetsBaseUrl: string;
  apiBaseUrl: string;
  bootstrap: unknown;
  outletAttributes: string;
  outletContent: string;
}

export interface ListingProductCardData {
  id: number;
  name: string;
  slug: string;
  href: string;
  imageUrl: string;
  brandName: string;
  price: number;
  priceFormatted: string;
  mrpFormatted: string | null;
  showDiscount: boolean;
  discountPercent: number;
  isPurchasable: boolean;
  variantId: number | null;
}

export interface ListingSidebarFiltersOptions {
  categoryLinksHtml: string;
  brandLinksHtml: string;
  allProductsActive?: boolean;
}

export interface ListingSectionOptions {
  filtersHtml: string;
  campaignBannerHtml: string;
  resultsCountLabel: string;
  productGridHtml: string;
  paginationHtml: string;
}

export function renderListingPageShell(options: ListingPageShellOptions): string {
  const assets = options.assetsBaseUrl.replace(/\/$/, '');
  const { seo, apiBaseUrl, bootstrap, outletAttributes, outletContent } = options;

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
  <script>${LISTING_SSR_GUARD_DETECT_SCRIPT}</script>
</head>
<body class="bg-secondary">
<div id="spa-header-slot"></div>
<main id="spa-outlet" class="spa-outlet" ${outletAttributes}>
${outletContent}
</main>
${renderListingFooter()}
<cart-drawer></cart-drawer>
<toast-notification></toast-notification>
<script type="module" src="${assets}/config/app-config.js"></script>
<script type="module" src="${assets}/components/cart-drawer.js"></script>
<script type="module" src="${assets}/spa-app.js"></script>
</body>
</html>`;
}

export function renderListingFooter(): string {
  return `
<footer class="bg-dark text-white py-8 mt-8">
  <div class="container text-center">
    <p class="mb-0" style="font-size:14px;">&copy; StoreFront. All rights reserved.</p>
  </div>
</footer>`;
}

export function renderListingTitleSection(title: string, description: string | null = null): string {
  return `
<section class="pb-4">
  <div class="container">
    <header class="py-8">
      <h2 id="productsPageTitle">${escapeHtml(title)}</h2>
      ${description ? `<p class="text-secondary mb-0">${escapeHtml(description)}</p>` : ''}
    </header>
  </div>
</section>`;
}

export function renderListingBreadcrumbSection(itemsHtml: string): string {
  return `
<section class="bg-neutral-100 py-3">
  <div class="container">
    <ul class="d-flex links-color-secondary text-secondary gap-1 flex-wrap mb-0">
      ${itemsHtml}
    </ul>
  </div>
</section>`;
}

export function renderListingSidebarFilters(options: ListingSidebarFiltersOptions): string {
  const allProductsClass = options.allProductsActive ? ' text-primary' : '';
  return `
<details open class="mb-6">
  <summary class="font-semibold text-lg">Categories</summary>
  <div class="pt-3">
    <nav class="nav nav-compact nav-col">
      <a class="nav-link bg-neutral-100 filter-link${allProductsClass}" href="/products" data-spa>All products</a>
      <a class="nav-link bg-neutral-100 filter-link" href="/categories" data-spa>Browse categories</a>
      ${options.categoryLinksHtml}
    </nav>
  </div>
</details>
<details open class="mb-6">
  <summary class="font-semibold text-lg">Brands</summary>
  <div class="pt-3">
    <nav class="nav nav-compact nav-col">
      <a class="nav-link bg-neutral-100 filter-link" href="/brands" data-spa>Browse brands</a>
      ${options.brandLinksHtml}
    </nav>
  </div>
</details>
<details open class="mb-6">
  <summary class="font-semibold text-lg">Price range</summary>
  <div class="pt-3">
    <div class="d-flex gap-4 justify-content-between my-3">
      <div><label class="text-secondary">Min</label><input class="form-control" id="priceMin" placeholder="Min" type="number" value=""></div>
      <div><label class="text-secondary">Max</label><input class="form-control" id="priceMax" placeholder="Max" type="number" value=""></div>
    </div>
    <button class="btn btn-primary-subtle w-100% apply-price-btn">Apply</button>
  </div>
</details>
<details open class="mb-6">
  <summary class="font-semibold text-lg">Sort by</summary>
  <div class="pt-3">
    <select class="form-select sort-select">
      <option value="newest" selected>Newest first</option>
      <option value="price_asc">Price: Low to High</option>
      <option value="price_desc">Price: High to Low</option>
      <option value="name_asc">Name: A–Z</option>
    </select>
  </div>
</details>`;
}

export function renderListingFilterLink(
  href: string,
  name: string,
  active = false,
): string {
  return `
<a class="nav-link bg-neutral-100 filter-link ${active ? 'text-primary' : ''}" href="${escapeHtml(href)}" data-spa>${escapeHtml(name)}</a>`;
}

export function renderListingCampaignBanner(campaign: ListingCampaignBanner | null): string {
  if (!campaign) return '';
  return `
<div class="card mb-4 overflow-hidden">
  ${campaign.imageUrl ? `<img src="${escapeHtml(campaign.imageUrl)}" alt="" class="w-100%" style="max-height:180px;object-fit:cover;">` : ''}
  <div class="p-4">
    <p class="text-primary mb-1" style="font-size:13px;font-weight:600;">${escapeHtml(campaign.discountLabel)}</p>
    <h5 class="mb-2"><a href="${escapeHtml(campaign.href)}" class="text-initial text-decoration-none" data-spa>${escapeHtml(campaign.title)}</a></h5>
    <a href="${escapeHtml(campaign.href)}" class="btn btn-neutral btn-sm" data-spa>View campaign</a>
  </div>
</div>`;
}

export function renderListingProductGrid(products: ListingProductCardData[]): string {
  if (!products.length) {
    return `<div class="col-12 py-10 text-center text-secondary">No products found. <a href="/products" data-spa class="text-primary">Browse all products</a></div>`;
  }
  return products.map((p) => renderListingProductCard(p)).join('');
}

export function renderListingProductCard(p: ListingProductCardData): string {
  const badge = p.showDiscount
    ? `<span class="badge badge-red" style="position:absolute;top:8px;left:8px;z-index:1;">-${p.discountPercent}%</span>`
    : '';
  const pricing = p.mrpFormatted
    ? `<del class="text-secondary mr-2">${escapeHtml(p.mrpFormatted)}</del><strong class="text-lg text-primary">${escapeHtml(p.priceFormatted)}</strong>`
    : `<strong class="text-lg text-primary">${escapeHtml(p.priceFormatted)}</strong>`;
  const itemId = p.variantId ? `${p.id}-v${p.variantId}` : String(p.id);
  const disabled = !p.isPurchasable ? 'disabled style="opacity:.5"' : '';

  return `
<div>
  <figure class="relative">
    <a href="${escapeHtml(p.href)}" class="d-block overflow-hidden rounded bg-neutral-200 h-80 max-sm:h-60" data-spa style="position:relative;">
      ${badge}
      <img src="${escapeHtml(p.imageUrl)}" class="w-full h-full" style="object-fit:contain;" alt="${escapeHtml(p.name)}" loading="lazy">
    </a>
    <figcaption class="py-3 d-grid gap-1">
      <p class="mb-1 overflow-hidden" style="height:40px;">
        <a href="${escapeHtml(p.href)}" class="text-initial hover:text-primary text-decoration-none" style="font-size:13px;" data-spa>${escapeHtml(p.name)}</a>
      </p>
      ${p.brandName ? `<span class="text-secondary" style="font-size:12px;">${escapeHtml(p.brandName)}</span>` : ''}
      <p class="mb-2">${pricing}</p>
      ${!p.isPurchasable ? '<span class="text-secondary" style="font-size:12px;">Currently unavailable</span>' : ''}
      <button class="btn btn-neutral lg:w-full add-to-cart-btn"
        data-id="${p.id}" data-item-id="${escapeHtml(itemId)}"
        data-name="${escapeHtml(p.name)}"
        data-price="${p.price}" data-img="${escapeHtml(p.imageUrl)}" data-slug="${escapeHtml(p.slug)}"
        ${disabled}>
        Add to cart
      </button>
    </figcaption>
  </figure>
</div>`;
}

export function buildListingResultsCountLabel(
  pagination: ListingPagination | null,
  productCount: number,
): string {
  const total = pagination?.total ?? productCount;
  if (!total) return 'No products found';
  const page = pagination?.page ?? 1;
  const limit = pagination?.limit ?? productCount;
  const from = (page - 1) * limit + 1;
  const to = Math.min(from + productCount - 1, total);
  return `Showing ${from}–${to} of ${total} products`;
}

export function renderListingPagination(
  pagination: ListingPagination | null,
  basePath: string,
): string {
  if (!pagination || pagination.totalPages <= 1) {
    return pagination
      ? `<span class="text-secondary" style="font-size:13px;">${pagination.total || 0} items</span>`
      : '';
  }

  const { page, totalPages, total } = pagination;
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

export function renderListingSection(options: ListingSectionOptions): string {
  return `
<section class="py-10">
  <div class="container">
    <div class="row">
      <aside class="md:col-3 mb-8">
        <button class="btn btn-default mb-3 w-100% md:hidden" onclick="this.nextElementSibling.classList.toggle('hidden')">
          Show/Hide filters
        </button>
        <div class="md:d-block pr-4" id="filtersPanel">
          ${options.filtersHtml}
        </div>
      </aside>
      <main class="md:col-9">
        <div id="campaignListingBanner">${options.campaignBannerHtml}</div>
        <header class="d-flex align-items-center border-bottom mb-4 pb-4">
          <div id="resultsCount" class="text-secondary" style="font-size:14px;">${escapeHtml(options.resultsCountLabel)}</div>
        </header>
        <div class="row row-cols-2 lg:row-cols-3 gap-rows-8 max-sm:gap-1" id="productGrid">
          ${options.productGridHtml}
        </div>
        <hr>
        <div class="d-flex my-4" id="pagination">${options.paginationHtml}</div>
      </main>
    </div>
  </div>
</section>
<script>${LISTING_SSR_GUARD_APPLY_SCRIPT}</script>`;
}
