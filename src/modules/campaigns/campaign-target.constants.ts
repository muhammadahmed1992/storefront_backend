import { BadRequestException } from '@nestjs/common';
import { CampaignTargetType, CAMPAIGN_TARGET_TYPES } from './dto/campaign.dto';

export const ENTITY_TARGET_TYPES = [
  'category',
  'brand',
  'product',
  'variant',
] as const;

export type EntityTargetType = (typeof ENTITY_TARGET_TYPES)[number];

export interface CampaignTargetIds {
  categoryIds: number[];
  brandIds: number[];
  productIds: number[];
  variantIds: number[];
}

/** Target ID arrays as sent on create/update DTOs (all optional). */
export type CampaignTargetIdsInput = {
  [K in keyof CampaignTargetIds]?: CampaignTargetIds[K];
};

export const ENTITY_BY_CAMPAIGN_TARGET: Record<
  Exclude<CampaignTargetType, 'store'>,
  EntityTargetType
> = {
  categories: 'category',
  brands: 'brand',
  products: 'product',
  variants: 'variant',
};

export const IDS_KEY_BY_CAMPAIGN_TARGET: Record<
  Exclude<CampaignTargetType, 'store'>,
  keyof Pick<CampaignTargetIds, 'categoryIds' | 'brandIds' | 'productIds' | 'variantIds'>
> = {
  categories: 'categoryIds',
  brands: 'brandIds',
  products: 'productIds',
  variants: 'variantIds',
};

export const RESPONSE_KEY_BY_ENTITY: Record<EntityTargetType, keyof CampaignTargetIds> = {
  category: 'categoryIds',
  brand: 'brandIds',
  product: 'productIds',
  variant: 'variantIds',
};

const LEGACY_CAMPAIGN_TARGET_MAP: Record<string, CampaignTargetType> = {
  all: 'store',
  global: 'store',
  category: 'categories',
  brand: 'brands',
  product: 'products',
  variant: 'variants',
};

export function emptyCampaignTargetIds(): CampaignTargetIds {
  return {
    categoryIds: [],
    brandIds: [],
    productIds: [],
    variantIds: [],
  };
}

export function normalizeCampaignTargetType(value?: string): CampaignTargetType {
  if (!value) return 'store';

  const normalized = LEGACY_CAMPAIGN_TARGET_MAP[value] ?? value;
  if (!(CAMPAIGN_TARGET_TYPES as readonly string[]).includes(normalized)) {
    throw new BadRequestException(`Invalid targetType "${value}"`);
  }

  return normalized as CampaignTargetType;
}

export function isEntityTargetType(value: string): value is EntityTargetType {
  return (ENTITY_TARGET_TYPES as readonly string[]).includes(value);
}

export function dedupePositiveIntIds(ids: number[] | undefined): number[] {
  if (!ids?.length) return [];
  return [...new Set(ids.filter((id) => Number.isInteger(id) && id > 0))];
}

export function getTargetIdsForCampaignType(
  targetType: CampaignTargetType,
  dto: CampaignTargetIdsInput,
): number[] {
  if (targetType === 'store') return [];
  const key = IDS_KEY_BY_CAMPAIGN_TARGET[targetType];
  return dedupePositiveIntIds(dto[key]);
}

export function toEntityTargetType(
  targetType: Exclude<CampaignTargetType, 'store'>,
): EntityTargetType {
  return ENTITY_BY_CAMPAIGN_TARGET[targetType];
}
