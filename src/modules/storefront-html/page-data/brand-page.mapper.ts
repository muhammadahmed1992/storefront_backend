import {
  brandListingPath,
  categoryListingPath,
  slugifySegment,
} from '../utils/storefront-path.util';
import { mapCategoryListingProduct } from './category-page.mapper';
import { BrandFilterLink, BrandListingProductCard } from './brand-page-data.types';

export function mapBrandListingProduct(
  product: Record<string, unknown>,
  currencyCode: string,
  assetsBaseUrl: string,
  apiBaseUrl: string,
  discountsEnabled: boolean,
): BrandListingProductCard {
  return mapCategoryListingProduct(
    product,
    currencyCode,
    assetsBaseUrl,
    apiBaseUrl,
    discountsEnabled,
  );
}

export function mapBrandCategoryFilterLink(
  row: Record<string, unknown>,
  brandSlug: string,
): BrandFilterLink {
  const name = String(row.name ?? '');
  const slug = String(row.slug ?? slugifySegment(name));
  const href = `${categoryListingPath(slug)}?brand=${encodeURIComponent(brandSlug)}`;
  return {
    id: Number(row.id),
    name,
    slug,
    href,
    active: false,
  };
}

export function mapBrandFilterLink(
  row: Record<string, unknown>,
  activeSlug: string | null,
): BrandFilterLink {
  const name = String(row.name ?? '');
  const slug = String(row.slug ?? slugifySegment(name));
  return {
    id: Number(row.id),
    name,
    slug,
    href: brandListingPath(slug),
    active: Boolean(activeSlug && slug === activeSlug),
  };
}

export function findCampaignForBrandId(
  brandId: number,
  campaigns: Array<Record<string, unknown>>,
): Record<string, unknown> | null {
  for (const campaign of campaigns) {
    const targetType = String(campaign.targetType ?? campaign.target_type ?? '');
    if (targetType !== 'brands' && targetType !== 'brand') continue;
    const ids = (campaign.brandIds ?? campaign.brand_ids) as number[] | undefined;
    if (Array.isArray(ids) && ids.map(Number).includes(Number(brandId))) {
      return campaign;
    }
  }
  return null;
}
