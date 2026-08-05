import { Injectable } from '@nestjs/common';
import { escapeHtml } from '@Common/utils/escape-html.util';
import {
  brandListingPath,
  campaignDetailPath,
  categoryListingPath,
} from '../utils/storefront-path.util';
import { RelatedProductCard, ProductPageData } from '../page-data/product-page-data.types';
import {
  activeVariants,
  buildProductHighlights,
  campaignEndsInDaysLabel,
  formatProductDetailPricingHtml,
  formatProductDetailSaveHtml,
  isPurchasableVariant,
  mapVariantPricing,
  variantLabel,
  variantStock,
} from '../page-data/product-page.mapper';
import { renderStorefrontDocument } from './storefront-shell.helpers';

@Injectable()
export class ProductPageTemplate {
  render(data: ProductPageData): string {
    const { seo, assetsBaseUrl, apiBaseUrl, bootstrap, productSlug, brandSlug } = data;
    const variantSku = bootstrap.listingContext?.sku || '';

    return renderStorefrontDocument({
      seo,
      assetsBaseUrl,
      apiBaseUrl,
      bootstrap,
      outletAttributes: [
        'data-storefront-ssr="product"',
        `data-product-slug="${escapeHtml(productSlug)}"`,
        `data-brand-slug="${escapeHtml(brandSlug)}"`,
        `data-variant-sku="${escapeHtml(variantSku)}"`,
      ].join(' '),
      outletContent: this.renderOutlet(data),
    });
  }

  private renderOutlet(data: ProductPageData): string {
    return `
${this.renderBreadcrumbs(data)}
<section style="padding: var(--space-10) 0;">
  <div class="container">
    <div id="productContent">
${this.renderProductContent(data)}
    </div>
  </div>
</section>`;
  }

  private renderBreadcrumbs(data: ProductPageData): string {
    const product = data.product;
    const displayTitle = this.displayTitle(data);
    const categoryName = String(product.categoryName ?? product.category_name ?? '');
    const catHref = data.categorySlug ? categoryListingPath(data.categorySlug) : '/products';

    return `
<section class="bg-neutral-100" style="padding: var(--space-6) 0;">
  <div class="container">
    <ul class="d-flex links-color-secondary text-secondary gap-1 flex-wrap mb-0" id="breadcrumbList">
      <li><a href="/" data-spa>Home</a></li>
      <li><span class="px-1">/</span><a href="/products" data-spa>Products</a></li>
      ${categoryName ? `<li><span class="px-1">/</span><a href="${escapeHtml(catHref)}" data-spa>${escapeHtml(categoryName)}</a></li>` : ''}
      <li><span class="px-1">/</span><span id="breadProduct">${escapeHtml(displayTitle)}</span></li>
    </ul>
  </div>
</section>`;
  }

  private displayTitle(data: ProductPageData): string {
    const product = data.product;
    const selected = this.selectedVariant(data);
    return String(selected?.displayName ?? selected?.display_name ?? product.name ?? data.productSlug);
  }

  private selectedVariant(data: ProductPageData) {
    const variants = activeVariants(data.product);
    return variants.find((v) => Number(v.id) === data.selectedVariantId)
      || variants[0]
      || null;
  }

  private renderProductContent(data: ProductPageData): string {
    const product = data.product;
    const currencyCode = data.tenantSettings.currencyCode;
    const discountsEnabled = data.discountsEnabled;
    const variants = activeVariants(product);
    const selectedVariant = this.selectedVariant(data);
    const displayTitle = this.displayTitle(data);
    const brandName = String(product.brandName ?? product.brand_name ?? '');
    const categoryName = String(product.categoryName ?? product.category_name ?? '');
    const catHref = data.categorySlug ? categoryListingPath(data.categorySlug) : '/products';
    const brandHref = data.brandSlug ? brandListingPath(data.brandSlug) : null;
    const pricing = mapVariantPricing(selectedVariant, product, currencyCode, discountsEnabled);
    const stock = variantStock(selectedVariant);
    const purchasable = isPurchasableVariant(product, selectedVariant);
    const mainImg = data.galleryUrls[0] || '';
    const attributes = (product.attributes as Array<Record<string, unknown>>) || [];
    const ingredients = (product.ingredients as Array<Record<string, unknown>>) || [];
    const campaign = data.productCampaign;
    const campaignEndsLabel = campaign ? campaignEndsInDaysLabel(campaign.validUntil ?? campaign.valid_until) : null;
    const highlights = buildProductHighlights(product);

    return `
<div class="pdp-layout">

  <div class="pdp-gallery">
    <figure class="pdp-gallery-figure">
      <a href="${escapeHtml(mainImg)}" class="pdp-gallery-main" data-zoom>
        <img src="${escapeHtml(mainImg)}" alt="${escapeHtml(displayTitle)}" class="pdp-gallery-image" id="mainImg" loading="eager">
      </a>
      ${data.galleryUrls.length > 1 ? `
      <div class="pdp-gallery-thumbs">
        ${data.galleryUrls.map((src, i) => `
        <button type="button" class="pdp-thumb-btn ${i === 0 ? 'is-active' : ''}" data-src="${escapeHtml(src)}" aria-label="View image ${i + 1}">
          <img src="${escapeHtml(src)}" alt="Thumbnail ${i + 1}" loading="lazy">
        </button>`).join('')}
      </div>` : ''}
    </figure>
  </div>

  <div class="pdp-info">
    <article class="pdp-info-inner">
      ${brandName && brandHref ? `
      <p class="pdp-brand">
        <a href="${escapeHtml(brandHref)}" data-spa>${escapeHtml(brandName)}</a>
      </p>` : ''}

      <h1 class="pdp-title" id="productTitle">${escapeHtml(displayTitle)}</h1>

      ${categoryName ? `
      <p class="pdp-category">
        <a href="${escapeHtml(catHref)}" data-spa>${escapeHtml(categoryName)}</a>
      </p>` : ''}

      <p id="stockDisplay" class="pdp-stock ${purchasable ? 'pdp-stock--available' : 'pdp-stock--unavailable'}">
        ${purchasable ? '✓ In stock' : (stock <= 0 ? '✕ Out of stock' : 'Currently unavailable')}
        ${selectedVariant?.sku ? `<span class="pdp-sku">SKU: ${escapeHtml(String(selectedVariant.sku))}</span>` : ''}
      </p>

      ${highlights.length ? `
      <div class="pdp-highlights">
        ${highlights.map((h) => `
        <div class="pdp-highlight-item">
          <svg class="pdp-highlight-icon" width="16" height="16" viewBox="0 0 16 16" fill="none">
            <path d="M13.3337 4L6.00033 11.3333L2.66699 8" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
          </svg>
          <span>${escapeHtml(h)}</span>
        </div>`).join('')}
      </div>` : ''}

      ${product.description ? `
      <div class="pdp-description-preview">
        ${escapeHtml(String(product.description).slice(0, 320))}${String(product.description).length > 320 ? '...' : ''}
      </div>` : ''}

      ${variants.length > 1 ? `
      <div class="pdp-field">
        <label class="pdp-field-label" for="variantSelect">
          Variant <span class="text-danger">*</span>
        </label>
        <select class="pdp-select" id="variantSelect" required>
          ${variants.map((v) => {
            const variantPricing = mapVariantPricing(v, product, currencyCode, discountsEnabled);
            const selected = Number(v.id) === Number(selectedVariant?.id);
            return `<option value="${Number(v.id)}" ${selected ? 'selected' : ''}>${escapeHtml(variantLabel(v))} — ${escapeHtml(variantPricing.priceFormatted)}</option>`;
          }).join('')}
        </select>
      </div>` : ''}

    </article>
  </div>

  <aside class="pdp-purchase">
    <div class="pdp-purchase-card">
      <div class="pdp-price-block">
        <div class="pdp-price" id="priceDisplay">${formatProductDetailPricingHtml(pricing)}</div>
        ${pricing.hasDiscount
          ? `<p class="pdp-savings" id="saveDisplay">${formatProductDetailSaveHtml(pricing, currencyCode)}</p>`
          : '<p class="pdp-savings" id="saveDisplay" style="display:none;"></p>'}
      </div>

      ${campaign ? `
      <div class="pdp-campaign">
        <div class="pdp-campaign-content">
          <a href="${escapeHtml(campaignDetailPath(String(campaign.slug ?? campaign.id ?? '')))}" class="pdp-campaign-title" data-spa>✦ ${escapeHtml(String(campaign.title ?? ''))}</a>
          ${campaignEndsLabel ? `<span class="pdp-campaign-expiry">${escapeHtml(campaignEndsLabel)}</span>` : ''}
        </div>
      </div>` : ''}

      <div class="pdp-field">
        <label class="pdp-field-label">Quantity</label>
        <div class="pdp-qty-control">
          <button type="button" class="pdp-qty-btn" id="qtyMinus" aria-label="Decrease quantity">−</button>
          <input type="number" class="pdp-qty-input" id="qtyInput" value="1" min="1" max="99" aria-label="Quantity">
          <button type="button" class="pdp-qty-btn" id="qtyPlus" aria-label="Increase quantity">+</button>
        </div>
      </div>

      <div class="pdp-actions">
        <button type="button" class="btn btn-primary pdp-btn-primary" id="addToCartBtn" ${!purchasable ? 'disabled' : ''}>Add to Cart</button>
        <button type="button" class="btn btn-primary-subtle pdp-btn-secondary" id="buyNowBtn" ${!purchasable ? 'disabled' : ''}>Buy Now</button>
        <div id="pdpWishlistSlot" class="pdp-wishlist-slot"></div>
      </div>

    </div>
  </aside>

</div>

<section class="pdp-section pdp-description-section">
  <div class="container">
    <div class="pdp-content-width">
      <h2 class="pdp-section-title">Product Story</h2>
      <div class="pdp-description-content">
        ${escapeHtml(String(product.description || 'No additional details available for this product.'))}
      </div>
    </div>
  </div>
</section>

${attributes.length || ingredients.length || selectedVariant?.sku ? `
<section class="pdp-section pdp-specifications-section">
  <div class="container">
    <div class="pdp-content-width">
      <h2 class="pdp-section-title">Specifications</h2>
      <dl class="pdp-spec-grid">
        ${brandName ? `
        <dt>Brand</dt>
        <dd>${brandHref ? `<a href="${escapeHtml(brandHref)}" data-spa>${escapeHtml(brandName)}</a>` : escapeHtml(brandName)}</dd>` : ''}
        ${categoryName ? `
        <dt>Category</dt>
        <dd>${escapeHtml(categoryName)}</dd>` : ''}
        ${selectedVariant?.sku ? `
        <dt>SKU</dt>
        <dd>${escapeHtml(String(selectedVariant.sku))}</dd>` : ''}
        ${attributes.map((a) => `
        <dt>${escapeHtml(String(a.attributeTypeName ?? a.name ?? 'Attribute'))}</dt>
        <dd>${escapeHtml(String(a.attributeValue ?? a.valueString ?? a.value ?? '—'))}</dd>`).join('')}
        ${ingredients.length ? `
        <dt>Ingredients</dt>
        <dd>${ingredients.map((ing) => `${escapeHtml(String(ing.name))}${ing.concentration ? ` (${escapeHtml(String(ing.concentration))})` : ''}`).join(', ')}</dd>` : ''}
      </dl>
    </div>
  </div>
</section>` : ''}

<section class="pdp-section pdp-reviews-section" id="productReviewsSection"></section>

${this.renderRelatedSection(data)}`;
  }

  private renderRelatedSection(data: ProductPageData): string {
    if (!data.relatedProducts.length) {
      return '';
    }

    return `
<section class="pdp-section pdp-related-section" id="relatedSection">
  <div class="container">
    <div class="home-section-head">
      <div>
        <h2 class="home-section-title">You May Also Like</h2>
        <p class="home-section-subtitle">Curated recommendations based on this product</p>
      </div>
    </div>
    <div class="row row-cols-2 lg:row-cols-4 gap-rows-8" id="relatedGrid">
      ${data.relatedProducts.map((p) => this.renderRelatedCard(p)).join('')}
    </div>
  </div>
</section>`;
  }

  private renderRelatedCard(p: RelatedProductCard): string {
    const badge = p.showDiscount
      ? `<span class="badge badge-red" style="position:absolute;top:8px;left:8px;z-index:1;">-${p.discountPercent}%</span>`
      : '';
    const pricing = p.mrpFormatted
      ? `<del class="text-secondary mr-2">${escapeHtml(p.mrpFormatted)}</del><strong class="text-primary">${escapeHtml(p.priceFormatted)}</strong>`
      : `<strong class="text-primary">${escapeHtml(p.priceFormatted)}</strong>`;
    const disabled = !p.isPurchasable ? 'disabled style="opacity:.5"' : '';

    return `
<div>
  <figure class="relative">
    <div class="product-card-image-wrap relative">
      <a href="${escapeHtml(p.href)}" class="d-block overflow-hidden rounded bg-neutral-200 h-80 max-sm:h-60" data-spa style="position:relative;">
        ${badge}
        <img src="${escapeHtml(p.imageUrl)}" class="w-full h-full" style="object-fit:contain;" alt="${escapeHtml(p.name)}" loading="lazy">
      </a>
    </div>
    <figcaption class="py-3 d-grid gap-1">
      <p class="mb-1" style="height:40px;overflow:hidden;font-size:13px;">
        <a href="${escapeHtml(p.href)}" class="text-initial hover:text-primary text-decoration-none" data-spa>${escapeHtml(p.name)}</a>
      </p>
      <p class="mb-2">${pricing}</p>
      <button class="btn btn-neutral w-full add-related-btn"
        data-id="${p.id}" data-name="${escapeHtml(p.name)}"
        data-price="${p.price}" data-img="${escapeHtml(p.imageUrl)}"
        ${disabled}>Add to cart</button>
    </figcaption>
  </figure>
</div>`;
  }
}
