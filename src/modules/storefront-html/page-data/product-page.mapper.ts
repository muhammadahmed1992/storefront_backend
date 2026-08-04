import { computeFinalPrice } from '@Modules/products/utils/pricing.util';
import { formatStorefrontMoney } from '../utils/storefront-money.util';
import { mapBrandListingProduct } from './brand-page.mapper';
import { RelatedProductCard } from './product-page-data.types';
import { campaignDiscountLabel, sortStorefrontCampaigns } from './home-page.mapper';
import { slugifySegment } from '../utils/storefront-path.util';
import { pickDefaultVariant } from './storefront-product.mapper.util';

export { pickDefaultVariant };

function roundMoney(value: number): number {
  return Math.round(Number(value) * 100) / 100;
}

export function activeVariants(product: Record<string, unknown>) {
  return ((product.variants as Array<Record<string, unknown>>) || []).filter(
    (v) => v.isActive !== false && v.is_active !== false,
  );
}

export function variantLabel(v: Record<string, unknown>): string {
  const attrs = (v.attributes as Array<Record<string, unknown>>) || (v.attrs as Array<Record<string, unknown>>) || [];
  if (attrs.length) {
    return attrs
      .map((a) => a.attributeValue || a.value)
      .filter(Boolean)
      .join(' / ');
  }
  return String(v.sku || `Variant ${v.id}`);
}

export function variantStock(v: Record<string, unknown> | null | undefined): number {
  if (!v) return 0;
  return Number(v.stockQuantity ?? v.stock_quantity ?? 0);
}

export function isPurchasableVariant(
  product: Record<string, unknown>,
  variant: Record<string, unknown> | null | undefined,
): boolean {
  if (!variant) return false;
  if (product.isPurchasable === false || product.is_purchasable === false) return false;
  if (variant.isActive === false || variant.is_active === false) return false;
  return variantStock(variant) > 0;
}

export function mapVariantPricing(
  variant: Record<string, unknown> | null | undefined,
  product: Record<string, unknown>,
  currencyCode: string,
  discountsEnabled: boolean,
) {
  const showMrp = product.showMrp === true || product.show_mrp === true;
  const price = variant
    ? Number(variant.finalPrice ?? variant.sellingPrice ?? variant.price ?? 0)
    : 0;
  const referencePrice = variant
    ? Number(variant.price ?? variant.sellingPrice ?? price)
    : price;
  const discountPercent = discountsEnabled
    ? Number(variant?.discountPercent ?? variant?.discount_percent ?? 0)
    : 0;
  const finalPrice = variant
    ? computeFinalPrice(referencePrice, discountPercent || null, { discountsEnabled })
    : price;
  const hasDiscount = showMrp && referencePrice > 0 && finalPrice > 0 && finalPrice < referencePrice;

  return {
    finalPrice,
    referencePrice,
    discountPercent: hasDiscount
      ? Math.round(((referencePrice - finalPrice) / referencePrice) * 100)
      : discountPercent,
    hasDiscount,
    priceFormatted: formatStorefrontMoney(finalPrice, currencyCode),
    mrpFormatted: hasDiscount ? formatStorefrontMoney(referencePrice, currencyCode) : null,
  };
}

function productMatchesCampaign(
  product: Record<string, unknown>,
  campaign: Record<string, unknown>,
): boolean {
  const targetType = String(campaign.targetType ?? campaign.target_type ?? '');
  const categoryId = Number(product.categoryId ?? product.category_id ?? 0);
  const brandId = Number(product.brandId ?? product.brand_id ?? 0);
  const productId = Number(product.id ?? 0);
  const variantIds = new Set(
    ((product.variants as Array<Record<string, unknown>>) || [])
      .map((v) => Number(v.id))
      .filter(Boolean),
  );

  if (targetType === 'store') return true;
  if (targetType === 'categories') {
    const ids = (campaign.categoryIds ?? campaign.category_ids) as number[] | undefined;
    return Array.isArray(ids) && ids.map(Number).includes(categoryId);
  }
  if (targetType === 'brands') {
    const ids = (campaign.brandIds ?? campaign.brand_ids) as number[] | undefined;
    return Array.isArray(ids) && ids.map(Number).includes(brandId);
  }
  if (targetType === 'products') {
    const ids = (campaign.productIds ?? campaign.product_ids) as number[] | undefined;
    return Array.isArray(ids) && ids.map(Number).includes(productId);
  }
  if (targetType === 'variants') {
    const ids = (campaign.variantIds ?? campaign.variant_ids) as number[] | undefined;
    return Array.isArray(ids) && ids.some((id) => variantIds.has(Number(id)));
  }
  return false;
}

function computeCampaignDiscountAmount(subtotal: number, campaign: Record<string, unknown>) {
  const amount = Number(subtotal ?? 0);
  if (!campaign || amount <= 0) {
    return { discountAmount: 0, totalAfterDiscount: roundMoney(amount) };
  }

  const minOrder = Number(campaign.minOrderAmount ?? campaign.min_order_amount ?? 0);
  if (amount < minOrder) {
    return { discountAmount: 0, totalAfterDiscount: roundMoney(amount) };
  }

  const discountType = String(campaign.discountType ?? campaign.discount_type ?? 'percent');
  const discountValue = Number(campaign.discountValue ?? campaign.discount_value ?? 0);
  let discountAmount =
    discountType === 'fixed_amount' ? discountValue : amount * (discountValue / 100);

  const maxDiscount = campaign.maxDiscountAmount ?? campaign.max_discount_amount;
  if (maxDiscount != null && Number(maxDiscount) > 0) {
    discountAmount = Math.min(discountAmount, Number(maxDiscount));
  }

  discountAmount = roundMoney(Math.min(discountAmount, amount));
  return {
    discountAmount,
    totalAfterDiscount: roundMoney(Math.max(0, amount - discountAmount)),
  };
}

export function findBestCheckoutCampaignForProduct(
  product: Record<string, unknown>,
  campaigns: Array<Record<string, unknown>>,
  unitPrice: number,
): Record<string, unknown> | null {
  const price = Number(unitPrice ?? 0);
  if (!product || price <= 0) return null;

  let bestCampaign: Record<string, unknown> | null = null;
  let bestAmount = 0;

  for (const campaign of sortStorefrontCampaigns(campaigns)) {
    if (!productMatchesCampaign(product, campaign)) continue;
    const { discountAmount } = computeCampaignDiscountAmount(price, campaign);
    if (discountAmount > bestAmount) {
      bestAmount = discountAmount;
      bestCampaign = campaign;
    }
  }

  return bestCampaign;
}

export function campaignBadgeLabel(campaign: Record<string, unknown>): string {
  const discountType = String(campaign.discountType ?? campaign.discount_type ?? '');
  if (discountType === 'percent') {
    return `${Number(campaign.discountValue ?? campaign.discount_value ?? 0)}% OFF`;
  }
  return 'SALE';
}

export function campaignEndsInDaysLabel(validUntil: unknown): string | null {
  if (!validUntil) return null;
  const diff = new Date(String(validUntil)).getTime() - Date.now();
  if (diff <= 0) return 'Ends today';
  const days = Math.ceil(diff / 86400000);
  if (days === 1) return 'Ends in 1 day';
  return `Ends in ${days} days`;
}

export function resolveGalleryUrls(
  product: Record<string, unknown>,
  assetsBaseUrl: string,
  apiBaseUrl: string,
): string[] {
  const resolve = (value: string | null | undefined) => {
    const raw = String(value || '').trim();
    if (!raw) return '';
    if (/^https?:\/\//i.test(raw) || raw.startsWith('data:')) return raw;
    const base = raw.startsWith('/uploads') ? apiBaseUrl : assetsBaseUrl;
    const normalizedBase = base.replace(/\/$/, '');
    const path = raw.startsWith('/') ? raw : `/${raw}`;
    return `${normalizedBase}${path}`;
  };

  const images = ((product.images as Array<Record<string, unknown>>) || [])
    .slice()
    .sort((a, b) => {
      if (a.isPrimary && !b.isPrimary) return -1;
      if (!a.isPrimary && b.isPrimary) return 1;
      return Number(a.displayOrder ?? a.display_order ?? 0) - Number(b.displayOrder ?? b.display_order ?? 0);
    });

  const urls = images.length
    ? images.map((img) => resolve(String(img.imageUrl ?? img.image_url ?? '')))
    : [resolve(String(product.primaryImageUrl ?? product.primary_image_url ?? ''))];

  const filtered = urls.filter(Boolean);
  if (filtered.length) return filtered;
  return [`${assetsBaseUrl.replace(/\/$/, '')}/uikit-images/product-basic/1.png`];
}

export function mapRelatedProductCard(
  product: Record<string, unknown>,
  currencyCode: string,
  assetsBaseUrl: string,
  apiBaseUrl: string,
  discountsEnabled: boolean,
): RelatedProductCard {
  return mapBrandListingProduct(
    product,
    currencyCode,
    assetsBaseUrl,
    apiBaseUrl,
    discountsEnabled,
  );
}

export function resolveBrandSlug(product: Record<string, unknown>): string {
  const explicit = product.brandSlug ?? product.brand_slug;
  if (explicit) return String(explicit);
  return slugifySegment(String(product.brandName ?? product.brand_name ?? ''));
}

export function resolveCategorySlug(
  product: Record<string, unknown>,
  fallback?: string,
): string {
  if (fallback) return fallback;
  return slugifySegment(String(product.categoryName ?? product.category_name ?? ''));
}

export function mapProductCampaignDiscountLabel(
  campaign: Record<string, unknown>,
  currencyCode: string,
): string {
  return campaignDiscountLabel(campaign, currencyCode);
}

export function formatProductDetailPricingHtml(pricing: {
  hasDiscount: boolean;
  priceFormatted: string;
  mrpFormatted: string | null;
}): string {
  if (pricing.hasDiscount && pricing.mrpFormatted) {
    return `<del class="text-secondary mr-2">${pricing.mrpFormatted}</del><strong class="text-xl text-primary">${pricing.priceFormatted}</strong>`;
  }
  return `<strong class="text-xl text-primary">${pricing.priceFormatted}</strong>`;
}

export function formatSaveDisplayText(
  pricing: {
    hasDiscount: boolean;
    referencePrice: number;
    finalPrice: number;
    discountPercent: number;
  },
  currencyCode: string,
): string {
  if (!pricing.hasDiscount) return '';
  const saved = formatStorefrontMoney(
    pricing.referencePrice - pricing.finalPrice,
    currencyCode,
  );
  return `You save ${saved} (${Math.round(pricing.discountPercent)}% off)`;
}

export function formatProductDetailSaveHtml(
  pricing: {
    hasDiscount: boolean;
    referencePrice: number;
    finalPrice: number;
    discountPercent: number;
  },
  currencyCode: string,
): string {
  if (!pricing.hasDiscount) return '';
  const saved = formatStorefrontMoney(
    pricing.referencePrice - pricing.finalPrice,
    currencyCode,
  );
  return `Save ${saved} <span class="pdp-savings-percent">(${Math.round(pricing.discountPercent)}% off)</span>`;
}

export function buildProductHighlights(product: Record<string, unknown>): string[] {
  const highlights: string[] = [];
  const attributes = (product.attributes as Array<Record<string, unknown>>) || [];
  const ingredients = (product.ingredients as Array<Record<string, unknown>>) || [];

  const suitableAttr = attributes.find((a) => {
    const name = String(a.attributeTypeName ?? a.name ?? '').toLowerCase();
    return name.includes('skin') || name.includes('suitable') || name.includes('type');
  });
  if (suitableAttr) {
    highlights.push(`Suitable for ${String(suitableAttr.attributeValue ?? suitableAttr.value ?? '')}`);
  }

  if (ingredients.length) {
    const topIngredients = ingredients.slice(0, 3).map((i) => String(i.name ?? '')).join(', ');
    highlights.push(`Key ingredients: ${topIngredients}`);
  }

  const volumeAttr = attributes.find((a) => {
    const name = String(a.attributeTypeName ?? a.name ?? '').toLowerCase();
    return name.includes('volume') || name.includes('size') || name.includes('ml') || name.includes('capacity');
  });
  if (volumeAttr) {
    highlights.push(String(volumeAttr.attributeValue ?? volumeAttr.value ?? ''));
  }

  const categoryName = String(product.categoryName ?? product.category_name ?? '');
  if (categoryName && !highlights.length) {
    highlights.push(`${categoryName} product`);
  }

  return highlights;
}

export function pickVariantBySku(
  product: Record<string, unknown>,
  sku?: string | null,
): Record<string, unknown> | null {
  const variants = activeVariants(product);
  if (!variants.length) return null;
  const normalizedSku = String(sku || '').trim().toLowerCase();
  if (normalizedSku) {
    const match = variants.find(
      (v) => String(v.sku || '').trim().toLowerCase() === normalizedSku,
    );
    if (match) return match;
  }
  return pickDefaultVariant(variants);
}
