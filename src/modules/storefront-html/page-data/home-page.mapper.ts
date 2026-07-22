import { computeFinalPrice } from '@Modules/products/utils/pricing.util';
import { formatStorefrontMoney } from '../utils/storefront-money.util';
import {
  categoryListingPath,
  campaignDetailPath,
  productDetailPath,
  slugifySegment,
} from '../utils/storefront-path.util';
import {
  HomeFeaturedCampaignCard,
  HomeFeaturedCategoryCard,
  HomeFeaturedProductCard,
} from './home-page-data.types';

function pickDefaultVariant(variants: Array<Record<string, unknown>> = []) {
  const active = variants.filter((v) => v.isActive !== false && v.is_active !== false);
  if (active.length === 1) return active[0];
  const inStock = active.filter(
    (v) => Number(v.stockQuantity ?? v.stock_quantity ?? 0) > 0,
  );
  if (inStock.length) return inStock[0];
  return active[0] || null;
}

function resolveImageUrl(
  value: string | null | undefined,
  assetsBaseUrl: string,
  apiBaseUrl: string,
): string {
  const raw = String(value || '').trim();
  if (!raw) return `${assetsBaseUrl.replace(/\/$/, '')}/uikit-images/product-basic/1.png`;
  if (/^https?:\/\//i.test(raw) || raw.startsWith('data:')) return raw;
  const base = raw.startsWith('/uploads') ? apiBaseUrl : assetsBaseUrl;
  const normalizedBase = base.replace(/\/$/, '');
  const path = raw.startsWith('/') ? raw : `/${raw}`;
  return `${normalizedBase}${path}`;
}

export function mapHomeFeaturedProduct(
  product: Record<string, unknown>,
  currencyCode: string,
  assetsBaseUrl: string,
  apiBaseUrl: string,
  discountsEnabled: boolean,
): HomeFeaturedProductCard {
  const variants = (product.variants as Array<Record<string, unknown>>) || [];
  const variant = pickDefaultVariant(variants);
  const showMrp = product.showMrp === true || product.show_mrp === true;
  const price = variant
    ? Number(variant.finalPrice ?? variant.sellingPrice ?? variant.price ?? 0)
    : 0;
  const referencePrice = variant ? Number(variant.price ?? variant.sellingPrice ?? price) : price;
  const discountPercent = discountsEnabled
    ? Number(variant?.discountPercent ?? variant?.discount_percent ?? 0)
    : 0;
  const finalPrice = variant
    ? computeFinalPrice(referencePrice, discountPercent || null, { discountsEnabled })
    : price;
  const hasDiscount = showMrp && referencePrice > 0 && finalPrice > 0 && finalPrice < referencePrice;
  const categorySlug = slugifySegment(
    String(product.categoryName ?? product.category_name ?? ''),
  );
  const productSlug = String(product.slug ?? product.id ?? '');

  return {
    id: Number(product.id),
    name: String(product.name ?? ''),
    href: productDetailPath(categorySlug, productSlug),
    imageUrl: resolveImageUrl(
      String(product.primaryImageUrl ?? product.primary_image_url ?? ''),
      assetsBaseUrl,
      apiBaseUrl,
    ),
    price: finalPrice,
    priceFormatted: formatStorefrontMoney(finalPrice, currencyCode),
    mrpFormatted: hasDiscount ? formatStorefrontMoney(referencePrice, currencyCode) : null,
    showDiscount: hasDiscount,
    discountPercent: hasDiscount
      ? Math.round(((referencePrice - finalPrice) / referencePrice) * 100)
      : 0,
    isPurchasable: product.isPurchasable !== false && product.is_purchasable !== false,
  };
}

export function mapHomeFeaturedCategory(
  category: Record<string, unknown>,
): HomeFeaturedCategoryCard {
  const name = String(category.name ?? '');
  const slug = String(category.slug ?? slugifySegment(name));
  return {
    id: Number(category.id),
    name,
    slug,
    href: categoryListingPath(slug),
  };
}

export function campaignDiscountLabel(
  campaign: Record<string, unknown>,
  currencyCode: string,
): string {
  if (campaign.discountType === 'percent' || campaign.discount_type === 'percent') {
    return `Save up to ${Number(campaign.discountValue ?? campaign.discount_value ?? 0)}%`;
  }
  return `Save ${formatStorefrontMoney(
    Number(campaign.discountValue ?? campaign.discount_value ?? 0),
    currencyCode,
  )}`;
}

export function mapHomeFeaturedCampaign(
  campaign: Record<string, unknown>,
  currencyCode: string,
  apiBaseUrl: string,
): HomeFeaturedCampaignCard {
  const slug = String(campaign.slug ?? campaign.id ?? '');
  const imageRaw = campaign.imageUrl ?? campaign.image_url;
  return {
    id: Number(campaign.id),
    title: String(campaign.title ?? ''),
    slug,
    href: campaignDetailPath(slug),
    imageUrl: imageRaw
      ? resolveImageUrl(String(imageRaw), apiBaseUrl, apiBaseUrl)
      : null,
    description: campaign.description ? String(campaign.description) : null,
    discountLabel: campaignDiscountLabel(campaign, currencyCode),
  };
}

export function sortStorefrontCampaigns<T extends Record<string, unknown>>(campaigns: T[]): T[] {
  return [...campaigns].sort((a, b) => {
    const pa = Number(a.priority ?? 0);
    const pb = Number(b.priority ?? 0);
    if (pb !== pa) return pb - pa;
    const fa = new Date(String(a.validFrom ?? a.valid_from ?? 0)).getTime();
    const fb = new Date(String(b.validFrom ?? b.valid_from ?? 0)).getTime();
    if (fb !== fa) return fb - fa;
    return (
      new Date(String(b.createdAt ?? b.created_at ?? 0)).getTime()
      - new Date(String(a.createdAt ?? a.created_at ?? 0)).getTime()
    );
  });
}
