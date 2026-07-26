import { Injectable } from '@nestjs/common';
import { escapeHtml } from '@Common/utils/escape-html.util';
import { HomePageData, HomeFeaturedCampaignCard, HomeFeaturedCategoryCard, HomeFeaturedProductCard } from '../page-data/home-page-data.types';
import { renderStorefrontDocument } from './storefront-shell.helpers';

@Injectable()
export class HomePageTemplate {
  render(data: HomePageData): string {
    const { seo, assetsBaseUrl, apiBaseUrl, bootstrap } = data;

    return renderStorefrontDocument({
      seo,
      assetsBaseUrl,
      apiBaseUrl,
      bootstrap,
      outletAttributes: 'data-storefront-ssr="home"',
      outletContent: this.renderOutlet(data),
    });
  }

  private renderOutlet(data: HomePageData): string {
    const primaryCampaign = data.campaignsEnabled && data.featuredCampaigns.length
      ? data.featuredCampaigns[0]
      : null;

    return `
<div class="home-page">
${this.renderHero(primaryCampaign)}
${this.renderTrustBar()}
${this.renderCampaigns(data)}
${this.renderFeaturedProducts(data)}
${this.renderCategories(data)}
${this.renderNewArrivals(data)}
${this.renderPromoBlock()}
${this.renderRecommended(data)}
${this.renderNewsletter()}
</div>`;
  }

  private renderHero(primaryCampaign: HomeFeaturedCampaignCard | null): string {
    const image = primaryCampaign?.imageUrl || 'uikit-images/banners/main-phone.png';
    const eyebrow = primaryCampaign
      ? escapeHtml(primaryCampaign.discountLabel)
      : 'Curated skincare &amp; beauty';
    const title = primaryCampaign?.title
      ? escapeHtml(primaryCampaign.title)
      : 'Discover your next essential';
    const subtitle = primaryCampaign?.description
      ? escapeHtml(primaryCampaign.description)
      : 'Explore dermatologist-trusted formulas, new arrivals, and exclusive offers — all in one place.';
    const primaryHref = primaryCampaign ? escapeHtml(primaryCampaign.href) : '/products';
    const primaryLabel = primaryCampaign ? 'Shop offer' : 'Shop all products';
    const badge = primaryCampaign
      ? `<div class="home-hero-badge vl-badge vl-badge-campaign">${escapeHtml(primaryCampaign.discountLabel)}</div>`
      : '';
    const timer = primaryCampaign?.validUntil
      ? `
        <div class="home-hero-timer" aria-live="polite" aria-label="Offer countdown">
          <span class="home-hero-timer-label type-label">Offer ends in</span>
          <div class="home-timer" role="timer">
            <div><span class="home-timer-num" id="timerD">00</span><small>Days</small></div>
            <div><span class="home-timer-num" id="timerH">00</span><small>Hrs</small></div>
            <div><span class="home-timer-num" id="timerM">00</span><small>Min</small></div>
            <div><span class="home-timer-num" id="timerS">00</span><small>Sec</small></div>
          </div>
        </div>`
      : '';

    return `
<section class="home-hero vl-section" id="homeHero" aria-labelledby="homeHeroTitle">
  <div class="container">
    <div class="home-hero-grid">
      <div class="home-hero-copy">
        <p class="home-hero-eyebrow type-label">${eyebrow}</p>
        <h1 class="home-hero-title type-hero" id="homeHeroTitle">${title}</h1>
        <p class="home-hero-subtitle type-body-lg">${subtitle}</p>
        <div class="home-hero-ctas">
          <a href="${primaryHref}" class="btn btn-primary btn-lg home-hero-cta-primary" data-spa>${primaryLabel}</a>
          <a href="/categories" class="btn btn-outline-primary home-hero-cta-secondary" data-spa>Browse categories</a>
        </div>
        ${timer}
      </div>
      <div class="home-hero-media">
        <figure class="home-hero-figure">
          <img src="${escapeHtml(image)}" alt="" class="home-hero-image" loading="eager" decoding="async">
        </figure>
        ${badge}
      </div>
    </div>
  </div>
</section>`;
  }

  private renderTrustBar(): string {
    const items = [
      { title: 'Secure checkout', description: 'Encrypted payments' },
      { title: 'Authentic products', description: 'Sourced from verified suppliers' },
      { title: 'Fast shipping', description: 'Tracked delivery options' },
      { title: 'Easy returns', description: 'Hassle-free policy' },
    ];

    return `
<section class="home-trust" id="homeTrustBar" aria-label="Store benefits">
  <div class="container">
    <ul class="home-trust-list">
      ${items.map((item) => `
      <li class="home-trust-item">
        <div>
          <strong class="home-trust-title">${escapeHtml(item.title)}</strong>
          <span class="home-trust-desc type-caption">${escapeHtml(item.description)}</span>
        </div>
      </li>`).join('')}
    </ul>
  </div>
</section>`;
  }

  private renderSectionHeader(title: string, subtitle: string, href = '', linkLabel = ''): string {
    const link = href
      ? `<a href="${escapeHtml(href)}" class="home-section-link" data-spa>${escapeHtml(linkLabel || 'View all')}</a>`
      : '';
    return `
<header class="home-section-head">
  <div class="home-section-head-text">
    <h2 class="home-section-title type-h2">${escapeHtml(title)}</h2>
    <p class="home-section-subtitle section-subtitle">${escapeHtml(subtitle)}</p>
  </div>
  ${link}
</header>`;
  }

  private renderCampaigns(data: HomePageData): string {
    if (!data.campaignsEnabled || data.featuredCampaigns.length === 0) {
      return '';
    }

    const viewAll = data.featuredCampaigns.length >= 2
      ? this.renderSectionHeader('Current offers', 'Limited-time promotions', '/campaigns', 'View all offers')
      : this.renderSectionHeader('Current offers', 'Limited-time promotions');

    const cards = data.featuredCampaigns.map((c) => `
<div class="home-grid-item">
  <article class="home-campaign-card card-interactive">
    ${c.imageUrl ? `<a href="${escapeHtml(c.href)}" class="home-campaign-media" data-spa tabindex="-1" aria-hidden="true"><img src="${escapeHtml(c.imageUrl)}" alt="" class="home-campaign-image" loading="lazy"><span class="home-campaign-badge vl-badge vl-badge-sale">${escapeHtml(c.discountLabel)}</span></a>` : ''}
    <div class="home-campaign-body">
      <p class="home-campaign-discount type-label">${escapeHtml(c.discountLabel)}</p>
      <h3 class="home-campaign-title type-h4"><a href="${escapeHtml(c.href)}" class="text-initial text-decoration-none" data-spa>${escapeHtml(c.title)}</a></h3>
      ${c.description ? `<p class="home-campaign-desc type-caption">${escapeHtml(c.description)}</p>` : ''}
      <a href="${escapeHtml(c.href)}" class="btn btn-primary btn-sm home-campaign-cta" data-spa>Shop offer</a>
    </div>
  </article>
</div>`).join('');

    return `
<section class="home-section vl-section" id="campaignsSection" aria-labelledby="homeCampaignsTitle">
  <div class="container">
    ${viewAll}
    <div class="home-grid home-grid--campaigns" id="campaignsGrid">${cards}</div>
  </div>
</section>`;
  }

  private renderProductCardHome(p: HomeFeaturedProductCard): string {
    const pricing = p.mrpFormatted
      ? `<del class="text-secondary mr-2">${escapeHtml(p.mrpFormatted)}</del><strong>${escapeHtml(p.priceFormatted)}</strong>`
      : `<strong>${escapeHtml(p.priceFormatted)}</strong>`;
    const disabled = p.isPurchasable ? '' : 'disabled style="opacity:.5"';

    return `
<div class="home-grid-item">
  <div>
    <a href="${escapeHtml(p.href)}" class="card hover:border-color-primary-300 overflow-hidden text-decoration-none d-block" data-spa>
      <div class="bg-neutral-200">
        <img src="${escapeHtml(p.imageUrl)}" class="w-100% h-55" alt="${escapeHtml(p.name)}" loading="lazy" style="object-fit:contain;">
      </div>
      <div class="p-4 d-grid gap-2">
        <div>${pricing}</div>
        <p class="text-secondary" style="font-size:13px;">${escapeHtml(p.name)}</p>
      </div>
    </a>
    <button class="btn btn-neutral w-100% mt-1 add-to-cart-btn"
      data-id="${p.id}" data-name="${escapeHtml(p.name)}"
      data-price="${p.price}" data-img="${escapeHtml(p.imageUrl)}" ${disabled}>
      Add to cart
    </button>
  </div>
</div>`;
  }

  private renderFeaturedProducts(data: HomePageData): string {
    const products = data.featuredProducts.slice(0, 5);
    const grid = products.length
      ? products.map((p) => this.renderProductCardHome(p)).join('')
      : '<div class="home-empty"><p class="type-caption">No products available yet.</p></div>';

    return `
<section class="home-section" id="featuredProductsSection">
  <div class="container">
    ${this.renderSectionHeader('Featured picks', 'Hand-selected for you')}
    <div class="home-grid home-grid--products" id="featuredProductsGrid">${grid}</div>
  </div>
</section>`;
  }

  private renderCategories(data: HomePageData): string {
    const grid = data.featuredCategories.length
      ? data.featuredCategories.map((c) => this.renderCategoryCard(c)).join('')
      : '<div class="home-empty"><p class="type-caption">No categories available yet.</p></div>';

    return `
<section class="home-section" id="categoryHighlights">
  <div class="container">
    ${this.renderSectionHeader('Shop by category', 'Find what your routine needs', '/categories', 'View all categories')}
    <div class="home-grid home-grid--categories" id="categoryGrid">${grid}</div>
  </div>
</section>`;
  }

  private renderCategoryCard(c: HomeFeaturedCategoryCard): string {
    return `
<div class="home-grid-item">
  <a href="${escapeHtml(c.href)}" class="home-category-card card-interactive" data-spa>
    <div class="home-category-media">
      <span class="home-category-fallback" aria-hidden="true">${escapeHtml(c.name.slice(0, 2).toUpperCase())}</span>
    </div>
    <span class="home-category-name type-h4">${escapeHtml(c.name)}</span>
  </a>
</div>`;
  }

  private renderNewArrivals(data: HomePageData): string {
    const products = data.featuredProducts.slice(5, 9);
    const grid = products.length
      ? products.map((p) => this.renderProductCardHome(p)).join('')
      : '<div class="home-empty"><p class="type-caption">No new arrivals yet.</p></div>';

    return `
<section class="home-section" id="newArrivalsSection">
  <div class="container">
    ${this.renderSectionHeader('New arrivals', 'The latest additions to our catalog', '/products?sortBy=created_at&amp;sortDir=desc', 'See all new')}
    <div class="home-grid home-grid--products" id="newArrivalsGrid">${grid}</div>
  </div>
</section>`;
  }

  private renderPromoBlock(): string {
    return `
<section class="home-promo vl-section" id="homePromo" aria-labelledby="homePromoTitle">
  <div class="container">
    <article class="home-promo-card">
      <div class="home-promo-copy">
        <p class="type-label">Seasonal edit</p>
        <h2 class="type-h2" id="homePromoTitle">Build a routine that works</h2>
        <p class="section-subtitle">Explore collections designed for every skin concern.</p>
        <a href="/products" class="btn btn-primary home-promo-cta" data-spa>Explore collections</a>
      </div>
      <div class="home-promo-media"><img src="uikit-images/banners/office.png" alt="" class="home-promo-image" loading="lazy"></div>
    </article>
  </div>
</section>`;
  }

  private renderRecommended(data: HomePageData): string {
    const products = data.featuredProducts.slice(0, 10);
    const grid = products.length
      ? products.map((p) => this.renderProductCardHome(p)).join('')
      : '<div class="home-empty"><p class="type-caption">No products to recommend yet.</p></div>';

    return `
<section class="home-section" id="recommendedSection">
  <div class="container">
    ${this.renderSectionHeader('Recommended for you', 'Popular choices right now')}
    <div class="home-grid home-grid--products home-grid--recommended" id="recommendedGrid">${grid}</div>
  </div>
</section>`;
  }

  private renderNewsletter(): string {
    return `
<section class="home-newsletter" id="homeNewsletter" aria-labelledby="homeNewsletterTitle">
  <div class="container">
    <div class="home-newsletter-card">
      <div class="home-newsletter-copy">
        <h2 class="type-h3" id="homeNewsletterTitle">Stay in the loop</h2>
        <p class="type-caption">Be first to know about new arrivals, offers, and skincare tips.</p>
      </div>
      <form class="home-newsletter-form" id="homeNewsletterForm" novalidate>
        <label class="visually-hidden" for="homeNewsletterEmail">Your email address</label>
        <input type="email" id="homeNewsletterEmail" class="form-control" placeholder="Your email address" autocomplete="email" required>
        <button type="submit" class="btn btn-primary" id="homeNewsletterSubmit">Subscribe</button>
      </form>
      <p class="home-newsletter-status type-caption" id="homeNewsletterStatus" role="status" aria-live="polite"></p>
      <p class="home-newsletter-cms type-caption">Newsletter signup — backend integration coming soon</p>
    </div>
  </div>
</section>`;
  }
}
