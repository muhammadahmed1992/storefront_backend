import { Injectable } from '@nestjs/common';
import { escapeHtml } from '@Common/utils/escape-html.util';
import { HomePageData } from '../page-data/home-page-data.types';

@Injectable()
export class HomePageTemplate {
  render(data: HomePageData): string {
    const { seo, assetsBaseUrl, apiBaseUrl, bootstrap } = data;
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
<main id="spa-outlet" class="spa-outlet" data-storefront-ssr="home">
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

  private renderOutlet(data: HomePageData): string {
    return `
${this.renderHero()}
${this.renderCampaigns(data)}
${this.renderFeaturedProducts(data)}
${this.renderCategories(data)}
${this.renderRecommended(data)}
${this.renderInquiryBanner()}`;
  }

  private renderHero(): string {
    return `
<section class="mb-5 mt-5">
  <div class="container">
    <main class="card p-3">
      <div class="row gap-x-3">
        <aside class="lg:w-65">
          <nav class="nav nav-col max-lg:hidden" id="homeSideNav">
            <a class="nav-link" href="/categories" data-spa>Browse categories</a>
            <a class="nav-link" href="/brands" data-spa>Browse brands</a>
            <a class="nav-link" href="/products?sortBy=created_at&amp;sortDir=desc" data-spa>New arrivals</a>
            <a class="nav-link" href="/products" data-spa>All products</a>
          </nav>
        </aside>
        <div class="lg:col">
          <div class="row gap-3">
            <div class="md:col-9">
              <article class="bg-primary-200 relative rounded overflow-hidden">
                <div class="absolute top-10 left-10">
                  <h2 class="mb-5 max-sm:text-lg">
                    <span class="text-primary">Premium Beauty</span><br>
                    Shop our catalog
                  </h2>
                  <a href="/products" class="btn btn-neutral btn-lg" data-spa>Shop now</a>
                </div>
                <img src="uikit-images/banners/main-phone.png" alt="Banner" class="lg:h-90 w-full rounded">
              </article>
            </div>
            <div class="md:col-3">
              <article class="rounded overflow-hidden bg-dark h-full bg-position-center bg-size-cover"
                style="background-image:url(uikit-images/banners/man.png);">
                <div class="bg-alpha-6 py-10 text-white text-center d-flex flex-col justify-content-between h-full">
                  <h5 class="text-xl mb-5">Get $10 off<br>for first order</h5>
                  <div><a href="/products" class="btn btn-outline border-white rounded-full" data-spa>Get offer</a></div>
                </div>
              </article>
            </div>
          </div>
        </div>
      </div>
    </main>
  </div>
</section>`;
  }

  private renderCampaigns(data: HomePageData): string {
    if (!data.campaignsEnabled || data.featuredCampaigns.length === 0) {
      return '';
    }

    const headerExtra = data.featuredCampaigns.length >= 2
      ? `<a href="/campaigns" class="ml-auto text-primary" data-spa>View all campaigns</a>`
      : '';

    const cards = data.featuredCampaigns.map((c) => `
<div class="col">
  <article class="card h-full overflow-hidden">
    ${c.imageUrl ? `<a href="${escapeHtml(c.href)}" data-spa><img src="${escapeHtml(c.imageUrl)}" alt="" class="w-100%" style="height:140px;object-fit:cover;"></a>` : ''}
    <div class="p-4 d-grid gap-2">
      <p class="text-primary mb-0" style="font-size:13px;font-weight:600;">${escapeHtml(c.discountLabel)}</p>
      <h5 class="mb-1"><a href="${escapeHtml(c.href)}" class="text-initial text-decoration-none" data-spa>${escapeHtml(c.title)}</a></h5>
      ${c.description ? `<p class="text-secondary mb-0" style="font-size:13px;">${escapeHtml(c.description)}</p>` : ''}
      <a href="${escapeHtml(c.href)}" class="btn btn-neutral btn-sm mt-2" data-spa>Shop Now</a>
    </div>
  </article>
</div>`).join('');

    return `
<section class="pb-5" id="campaignsSection">
  <div class="container">
    <header class="mb-4 d-flex align-items-center">
      <h4 class="mb-0">Active campaigns</h4>
      ${headerExtra}
    </header>
    <div class="row row-cols-1 md:row-cols-2 lg:row-cols-3 gap-4" id="campaignsGrid">
      ${cards}
    </div>
  </div>
</section>`;
  }

  private renderFeaturedProducts(data: HomePageData): string {
    const deals = data.featuredProducts.slice(0, 5);
    const dealsHtml = deals.length
      ? deals.map((p) => `
<div class="md:col sm:col-4 col-6 border-left">
  <figure class="p-2">
    <a href="${escapeHtml(p.href)}" class="d-block" data-spa><img class="rounded" src="${escapeHtml(p.imageUrl)}" alt="${escapeHtml(p.name)}" style="height:100px;width:100%;object-fit:contain;"></a>
    <div class="px-2 py-3 text-center">
      <p class="mb-2" style="font-size:12px;"><a href="${escapeHtml(p.href)}" class="text-secondary" data-spa>${escapeHtml(p.name.length > 30 ? `${p.name.slice(0, 30)}…` : p.name)}</a></p>
      ${p.showDiscount
        ? `<span class="bg-red-100 text-red px-3 py-1 d-inline-block rounded-full">-${p.discountPercent}%</span>`
        : `<span class="text-primary">${escapeHtml(p.priceFormatted)}</span>`}
    </div>
  </figure>
</div>`).join('')
      : `<div class="col-12 p-6 text-center text-secondary">No featured products available.</div>`;

    return `
<section class="pb-5">
  <div class="container">
    <div class="card overflow-hidden">
      <div class="md:d-flex gap-x-0">
        <aside class="lg:w-70 flex-shrink-0 max-lg:border-bottom">
          <div class="p-6">
            <header class="mb-5">
              <h4>Featured products</h4>
              <p class="text-secondary">Available now</p>
            </header>
            <div class="timer mb-5">
              <div><span class="num" id="timerD">00</span><small>Days</small></div>
              <div><span class="num" id="timerH">00</span><small>Hours</small></div>
              <div><span class="num" id="timerM">00</span><small>Min</small></div>
              <div><span class="num" id="timerS">00</span><small>Sec</small></div>
            </div>
          </div>
        </aside>
        <div class="row gap-cols-0" id="dealsRow">
          ${dealsHtml}
        </div>
      </div>
    </div>
  </div>
</section>`;
  }

  private renderCategories(data: HomePageData): string {
    const categoriesHtml = data.featuredCategories.length
      ? data.featuredCategories.map((c) => `
<div class="col">
  <a href="${escapeHtml(c.href)}" class="card p-4 text-decoration-none d-block text-center" data-spa>
    <strong>${escapeHtml(c.name)}</strong>
  </a>
</div>`).join('')
      : `<div class="col-12 text-secondary">No categories available.</div>`;

    return `
<section class="pb-5" id="categoryHighlights">
  <div class="container">
    <header class="mb-4 d-flex align-items-center">
      <h4 class="mb-0">Shop by category</h4>
      <a href="/categories" class="ml-auto text-primary" data-spa>View all</a>
    </header>
    <div class="row row-cols-2 md:row-cols-4 gap-4" id="categoryGrid">
      ${categoriesHtml}
    </div>
  </div>
</section>`;
  }

  private renderRecommended(data: HomePageData): string {
    const cards = data.featuredProducts.slice(0, 10);
    const gridHtml = cards.length
      ? cards.map((p) => `
<div>
  <a href="${escapeHtml(p.href)}" class="card hover:border-color-primary-300 overflow-hidden text-decoration-none d-block" data-spa>
    <div class="bg-neutral-200">
      <img src="${escapeHtml(p.imageUrl)}" class="w-100% h-55" alt="${escapeHtml(p.name)}" loading="lazy" style="object-fit:contain;">
    </div>
    <div class="p-4 d-grid gap-2">
      <div>
        ${p.mrpFormatted ? `<del class="text-secondary mr-2">${escapeHtml(p.mrpFormatted)}</del>` : ''}
        <strong>${escapeHtml(p.priceFormatted)}</strong>
      </div>
      <p class="text-secondary" style="font-size:13px;">${escapeHtml(p.name)}</p>
    </div>
  </a>
  <button class="btn btn-neutral w-100% mt-1 add-to-cart-btn"
    data-id="${p.id}" data-name="${escapeHtml(p.name)}"
    data-price="${p.price}" data-img="${escapeHtml(p.imageUrl)}"
    ${p.isPurchasable ? '' : 'disabled style="opacity:.5"'}>
    Add to cart
  </button>
</div>`).join('')
      : `<div class="col-12 text-secondary p-4">No products to recommend yet.</div>`;

    return `
<section class="py-2">
  <div class="container">
    <header class="mb-6"><h4>Recommended for you</h4></header>
    <div class="row row-cols-2 gap-4 md:row-cols-3 lg:row-cols-5" id="recommendedGrid">
      ${gridHtml}
    </div>
  </div>
</section>`;
  }

  private renderInquiryBanner(): string {
    return `
<section class="py-5">
  <div class="container">
    <article class="bg-primary-100 p-3 lg:p-6 rounded my-6 bg-size-cover"
      style="background-image:url(uikit-images/banners/office.png);">
      <div class="d-flex justify-content-between max-sm:flex-col gap-4">
        <div class="p-5 max-w-100">
          <h2 class="mb-4 lg:text-3xl">Need a bulk order?<br>Send us an inquiry</h2>
          <p class="mb-5 text-lg text-secondary">Get the best prices on wholesale orders.</p>
        </div>
        <article class="card lg:col-4 shadow">
          <form class="card-body" id="inquiryForm">
            <h5 class="mb-4">Send quote to suppliers</h5>
            <div class="mb-4">
              <input type="text" class="form-control" placeholder="What item do you need?" required>
            </div>
            <div class="mb-4">
              <textarea class="form-control min-h-20" placeholder="More details…" rows="3"></textarea>
            </div>
            <div class="mb-4 d-flex gap-2" style="max-width:250px;">
              <input type="number" class="form-control" placeholder="Qty" min="1">
              <select class="form-select">
                <option>Pcs</option><option>Kgs</option><option>Litres</option>
              </select>
            </div>
            <button type="submit" class="btn btn-primary">Send inquiry</button>
          </form>
        </article>
      </div>
    </article>
  </div>
</section>`;
  }

  private renderFooter(): string {
    return `
<footer class="bg-neutral-100 border-top" id="spa-footer">
  <section class="py-12 links-secondary container d-grid gap-5 grid-cols-2 md:grid-cols-4 lg:grid-cols-5">
    <div>
      <h6 class="mb-3">Company</h6>
      <ul class="nav nav-col gap-2">
        <li><a href="#">About Us</a></li>
        <li><a href="#">Investors</a></li>
        <li><a href="#">Careers</a></li>
        <li><a href="#">Blog &amp; News</a></li>
      </ul>
    </div>
    <div>
      <h6 class="mb-3">Buyers</h6>
      <ul class="nav nav-col gap-2">
        <li><a href="/products" data-spa>Find products</a></li>
      </ul>
    </div>
  </section>
  <hr class="my-0">
  <section class="text-center py-6">
    <p class="fs-sm text-secondary">Copyright © 2026 StoreFront. All rights reserved.</p>
  </section>
</footer>`;
  }
}
