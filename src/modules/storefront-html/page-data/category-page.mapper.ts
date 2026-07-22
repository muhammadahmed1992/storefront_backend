import {
  categoryListingPath,
  slugifySegment,
} from '../utils/storefront-path.util';
import { mapHomeFeaturedProduct } from './home-page.mapper';
import { CategoryFilterLink, CategoryListingProductCard } from './category-page-data.types';

function pickDefaultVariant(variants: Array<Record<string, unknown>> = []) {
  const active = variants.filter((v) => v.isActive !== false && v.is_active !== false);
  if (active.length === 1) return active[0];
  const inStock = active.filter(
    (v) => Number(v.stockQuantity ?? v.stock_quantity ?? 0) > 0,
  );
  if (inStock.length) return inStock[0];
  return active[0] || null;
}

export function mapCategoryListingProduct(
  product: Record<string, unknown>,
  currencyCode: string,
  assetsBaseUrl: string,
  apiBaseUrl: string,
  discountsEnabled: boolean,
): CategoryListingProductCard {
  const base = mapHomeFeaturedProduct(
    product,
    currencyCode,
    assetsBaseUrl,
    apiBaseUrl,
    discountsEnabled,
  );
  const variants = (product.variants as Array<Record<string, unknown>>) || [];
  const variant = pickDefaultVariant(variants);

  return {
    id: base.id,
    name: base.name,
    slug: String(product.slug ?? product.id ?? ''),
    href: base.href,
    imageUrl: base.imageUrl,
    brandName: String(product.brandName ?? product.brand_name ?? ''),
    price: base.price,
    priceFormatted: base.priceFormatted,
    mrpFormatted: base.mrpFormatted,
    showDiscount: base.showDiscount,
    discountPercent: base.discountPercent,
    isPurchasable: base.isPurchasable,
    variantId: variant ? Number(variant.id) : null,
    stockQuantity: variant ? Number(variant.stockQuantity ?? variant.stock_quantity ?? 0) : 0,
  };
}

export function mapCategoryFilterLink(
  row: Record<string, unknown>,
  activeSlug: string | null,
): CategoryFilterLink {
  const name = String(row.name ?? '');
  const slug = String(row.slug ?? slugifySegment(name));
  return {
    id: Number(row.id),
    name,
    slug,
    href: categoryListingPath(slug),
    active: Boolean(activeSlug && slug === activeSlug),
  };
}

export function findCampaignForCategoryId(
  categoryId: number,
  campaigns: Array<Record<string, unknown>>,
): Record<string, unknown> | null {
  for (const campaign of campaigns) {
    const targetType = String(campaign.targetType ?? campaign.target_type ?? '');
    if (targetType !== 'categories' && targetType !== 'category') continue;
    const ids = (campaign.categoryIds ?? campaign.category_ids) as number[] | undefined;
    if (Array.isArray(ids) && ids.map(Number).includes(Number(categoryId))) {
      return campaign;
    }
  }
  return null;
}
