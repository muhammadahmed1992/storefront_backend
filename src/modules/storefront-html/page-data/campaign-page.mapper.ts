import { mapBrandListingProduct } from './brand-page.mapper';
import { CampaignListingProductCard } from './campaign-page-data.types';
import { formatStorefrontMoney } from '../utils/storefront-money.util';
import { campaignDiscountLabel } from './home-page.mapper';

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

export function resolveCampaignBannerUrl(
  value: string | null | undefined,
  assetsBaseUrl: string,
  apiBaseUrl: string,
): string | null {
  const raw = String(value || '').trim();
  if (!raw) return null;
  return resolveImageUrl(raw, assetsBaseUrl, apiBaseUrl);
}

export function mapCampaignListingProduct(
  product: Record<string, unknown>,
  currencyCode: string,
  assetsBaseUrl: string,
  apiBaseUrl: string,
  discountsEnabled: boolean,
): CampaignListingProductCard {
  return mapBrandListingProduct(
    product,
    currencyCode,
    assetsBaseUrl,
    apiBaseUrl,
    discountsEnabled,
  );
}

export function formatCampaignPeriodLabel(
  validFrom: unknown,
  validUntil: unknown,
): string {
  const fmt = (iso: unknown) =>
    new Date(String(iso)).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  if (validFrom && validUntil) {
    return `${fmt(validFrom)} – ${fmt(validUntil)}`;
  }
  if (validUntil) return `Until ${fmt(validUntil)}`;
  return '';
}

export function campaignEndsInDaysLabel(validUntil: unknown): string | null {
  if (!validUntil) return null;
  const diff = new Date(String(validUntil)).getTime() - Date.now();
  if (diff <= 0) return 'Ends today';
  const days = Math.ceil(diff / 86400000);
  if (days === 1) return 'Ends in 1 day';
  return `Ends in ${days} days`;
}

export function mapCampaignDiscountLabel(
  campaign: Record<string, unknown>,
  currencyCode: string,
): string {
  return campaignDiscountLabel(campaign, currencyCode);
}

export function mapCampaignMembershipHint(
  campaign: Record<string, unknown>,
  currencyCode: string,
): string {
  const label = mapCampaignDiscountLabel(campaign, currencyCode);
  return label ? `Campaign offer: ${label}` : '';
}

export function formatCampaignProductPricing(
  card: CampaignListingProductCard,
): { pricingHtml: string; showUnavailable: boolean } {
  const pricing = card.mrpFormatted
    ? `<del class="text-secondary mr-2">${card.mrpFormatted}</del><strong class="text-lg text-primary">${card.priceFormatted}</strong>`
    : `<strong class="text-lg text-primary">${card.priceFormatted}</strong>`;
  return {
    pricingHtml: pricing,
    showUnavailable: !card.isPurchasable,
  };
}

export function formatMoneyLabel(amount: number, currencyCode: string): string {
  return formatStorefrontMoney(amount, currencyCode);
}
