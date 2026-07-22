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
  campaignEndsInDaysLabel,
  formatProductDetailPricingHtml,
  formatSaveDisplayText,
  isPurchasableVariant,
  mapVariantPricing,
  variantLabel,
  variantStock,
} from '../page-data/product-page.mapper';

@Injectable()
export class ProductPageTemplate {
  render(data: ProductPageData): string {
    const { seo, assetsBaseUrl, apiBaseUrl, bootstrap, productSlug } = data;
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
<main id="spa-outlet" class="spa-outlet" data-storefront-ssr="product" data-product-slug="${escapeHtml(productSlug)}">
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

  private renderOutlet(data: ProductPageData): string {
    return `
${this.renderBreadcrumbs(data)}
<section class="py-10">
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
<section class="bg-neutral-100 py-4">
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
    const variants = activeVariants(product);
    const selected = variants.find((v) => Number(v.id) === data.selectedVariantId)
      || variants[0]
      || null;
    return String(selected?.displayName ?? selected?.display_name ?? product.name ?? data.productSlug);
  }

  private renderProductContent(data: ProductPageData): string {
    const product = data.product;
    const currencyCode = data.tenantSettings.currencyCode;
    const discountsEnabled = data.discountsEnabled;
    const variants = activeVariants(product);
    const selectedVariant = variants.find((v) => Number(v.id) === data.selectedVariantId)
      || variants[0]
      || null;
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

    return `
<div class="row">

  <aside class="lg:col-5 md:col-6">
    <figure class="gallery-wrap mb-5 lg:mb-0">
      <a href="${escapeHtml(mainImg)}" class="d-block bg-neutral-200 rounded" style="height:450px;">
        <img src="${escapeHtml(mainImg)}" alt="${escapeHtml(displayTitle)}" class="w-full h-full rounded" style="object-fit:contain;" id="mainImg">
      </a>
      ${data.galleryUrls.length > 1 ? `
      <div class="my-3 gap-1 overflow-auto whitespace-nowrap scrollbar-thin text-center">
        ${data.galleryUrls.map((src, i) => `
        <a href="#" class="item-thumb hover:opacity-80 thumb-btn" data-src="${escapeHtml(src)}">
          <img class="rounded" height="70" src="${escapeHtml(src)}" alt="Thumb ${i + 1}" style="object-fit:contain;">
        </a>`).join('')}
      </div>` : ''}
    </figure>
  </aside>

  <main class="lg:col-4 md:col-6">
    <article>
      <h5 class="mt-2" id="productTitle">${escapeHtml(displayTitle)}</h5>
      ${brandName && brandHref ? `<p class="text-secondary mb-2"><a href="${escapeHtml(brandHref)}" data-spa>${escapeHtml(brandName)}</a></p>` : ''}
      ${categoryName ? `<p class="text-secondary mb-2"><a href="${escapeHtml(catHref)}" data-spa>${escapeHtml(categoryName)}</a></p>` : ''}

      <p id="stockDisplay" class="${purchasable ? 'text-green' : 'text-secondary'} d-flex align-items-center mb-3">
        ${purchasable ? 'In stock' : (stock <= 0 ? 'Out of stock' : 'Currently unavailable')}
        ${selectedVariant?.sku ? `<span class="text-muted ml-2">• SKU: ${escapeHtml(String(selectedVariant.sku))}</span>` : ''}
      </p>

      ${product.description ? `<p class="my-4 text-secondary">${escapeHtml(String(product.description))}</p>` : ''}

      ${variants.length > 1 ? `
      <div class="mb-4">
        <p class="form-label font-semibold mb-2">Variant <span class="text-danger">*</span></p>
        <select class="form-select" id="variantSelect" required>
          ${variants.map((v) => {
            const variantPricing = mapVariantPricing(v, product, currencyCode, discountsEnabled);
            const selected = Number(v.id) === Number(selectedVariant?.id);
            return `<option value="${Number(v.id)}" ${selected ? 'selected' : ''}>${escapeHtml(variantLabel(v))} — ${escapeHtml(variantPricing.priceFormatted)}</option>`;
          }).join('')}
        </select>
      </div>` : ''}

      ${attributes.length ? `
      <ul class="my-4 list-style-disc list-postion-inside d-flex flex-col gap-1">
        ${attributes.map((a) => `<li><strong>${escapeHtml(String(a.attributeTypeName ?? a.name ?? 'Attribute'))}:</strong> ${escapeHtml(String(a.attributeValue ?? a.valueString ?? a.value ?? '—'))}</li>`).join('')}
      </ul>` : ''}

      ${ingredients.length ? `
      <div class="mb-4">
        <p class="form-label font-semibold mb-2">Ingredients</p>
        <ul class="list-style-disc list-postion-inside">
          ${ingredients.map((ing) => `<li>${escapeHtml(String(ing.name))}${ing.concentration ? ` (${escapeHtml(String(ing.concentration))})` : ''}</li>`).join('')}
        </ul>
      </div>` : ''}

      <div class="mb-5">
        <p class="form-label font-semibold mb-3">Quantity:</p>
        <div class="d-flex">
          <button class="btn btn-icon btn-default rounded-right-0" id="qtyMinus" style="margin-right:-1px;">−</button>
          <input class="form-control rounded-0 text-center flex-shrink" id="qtyInput" value="1" min="1" max="99" type="number" style="max-width:60px;position:relative;z-index:10;">
          <button class="btn btn-icon btn-default rounded-left-0" id="qtyPlus" style="margin-left:-1px;">+</button>
        </div>
      </div>
    </article>
  </main>

  <aside class="lg:col-3 md:col-6">
    <div class="card p-4 border-primary border-width-2">
      <div class="mb-1" id="priceDisplay">${formatProductDetailPricingHtml(pricing)}</div>
      <p class="text-green text-sm mb-3" id="saveDisplay" ${pricing.hasDiscount ? '' : 'style="display:none"'}>${escapeHtml(formatSaveDisplayText(pricing, currencyCode))}</p>
      ${campaign ? `
      <div class="mb-3 p-3 rounded" style="background:#fef2f2;border:1px solid #fecaca;">
        <p class="mb-1" style="font-size:13px;font-weight:600;">Included in</p>
        <p class="mb-1"><a href="${escapeHtml(campaignDetailPath(String(campaign.slug ?? campaign.id ?? '')))}" class="text-initial" data-spa>${escapeHtml(String(campaign.title ?? ''))} Campaign</a></p>
        ${campaignEndsLabel ? `<p class="text-secondary mb-0" style="font-size:12px;">${escapeHtml(campaignEndsLabel)}</p>` : ''}
      </div>` : ''}
      <p class="text-sm text-secondary mb-4">Price per piece, includes VAT</p>

      <div class="d-grid gap-2">
        <button class="btn btn-primary" id="addToCartBtn" ${!purchasable ? 'disabled' : ''}>Add to cart</button>
        <button class="btn btn-primary-subtle" id="buyNowBtn" ${!purchasable ? 'disabled' : ''}>Buy now</button>
      </div>
    </div>
  </aside>

</div>

<hr class="mt-8">

<div class="row pt-8">
  <div class="lg:col-12">
    <article class="article-wrap">
      <h5 class="mb-2">Detailed information</h5>
      <p class="text-secondary">${escapeHtml(String(product.description || 'No additional details available.'))}</p>
      ${attributes.length ? `
      <table class="table border-top mt-4">
        ${attributes.map((a) => `<tr><th>${escapeHtml(String(a.attributeTypeName ?? a.name ?? 'Attribute'))}</th><td>${escapeHtml(String(a.attributeValue ?? a.valueString ?? a.value ?? '—'))}</td></tr>`).join('')}
      </table>` : ''}
      ${ingredients.length ? `
      <h6 class="mt-4 mb-2">Ingredients</h6>
      <table class="table border-top">
        ${ingredients.map((ing) => `<tr><th>${escapeHtml(String(ing.name))}</th><td>${escapeHtml(String(ing.concentration || '—'))}</td></tr>`).join('')}
      </table>` : ''}
    </article>
  </div>
</div>

<br>

${this.renderRelatedSection(data)}`;
  }

  private renderRelatedSection(data: ProductPageData): string {
    if (!data.relatedProducts.length) {
      return '';
    }

    return `
<div id="relatedSection">
  <h5 class="mb-5 text-xl">You may also like</h5>
  <div class="row row-cols-2 lg:row-cols-4 gap-rows-8 max-sm:gap-1" id="relatedGrid">
    ${data.relatedProducts.map((p) => this.renderRelatedCard(p)).join('')}
  </div>
</div>`;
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
    <a href="${escapeHtml(p.href)}" class="d-block overflow-hidden rounded bg-neutral-200 h-80 max-sm:h-60" data-spa style="position:relative;">
      ${badge}
      <img src="${escapeHtml(p.imageUrl)}" class="w-full h-full" style="object-fit:contain;" alt="${escapeHtml(p.name)}" loading="lazy">
    </a>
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

  private renderFooter(): string {
    return `
<footer class="bg-dark text-white py-8 mt-8">
  <div class="container text-center">
    <p class="mb-0" style="font-size:14px;">&copy; StoreFront. All rights reserved.</p>
  </div>
</footer>`;
  }
}
