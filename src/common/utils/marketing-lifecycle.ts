/**
 * Marketing entity lifecycle (campaigns, promo codes).
 * List filters reuse catalog lifecycle (active/inactive/deleted/all).
 * Display status is computed from dates, usage, and archive state.
 */

import {
  applyCatalogLifecycleFilter,
  getCatalogLifecycleStatus,
  parseCatalogLifecycleFilter,
  toCatalogResponse,
  CatalogLifecycleStatus,
  CatalogLifecycleFilter,
} from './catalog-lifecycle';

export {
  applyCatalogLifecycleFilter,
  getCatalogLifecycleStatus,
  parseCatalogLifecycleFilter,
  toCatalogResponse,
  CatalogLifecycleStatus,
  CatalogLifecycleFilter,
};

export type CampaignDisplayStatus =
  | 'draft'
  | 'scheduled'
  | 'active'
  | 'expired'
  | 'deleted';

export type PromoDisplayStatus =
  | 'inactive'
  | 'scheduled'
  | 'active'
  | 'expired'
  | 'exhausted'
  | 'deleted';

export function getCampaignDisplayStatus(row: {
  is_active?: boolean | null;
  deleted_at?: Date | string | null;
  valid_from?: Date | string | null;
  valid_until?: Date | string | null;
}): CampaignDisplayStatus {
  if (row.deleted_at != null) {
    return 'deleted';
  }
  if (row.is_active === false) {
    return 'draft';
  }

  const now = Date.now();
  if (row.valid_from && new Date(row.valid_from).getTime() > now) {
    return 'scheduled';
  }
  if (row.valid_until && new Date(row.valid_until).getTime() < now) {
    return 'expired';
  }
  return 'active';
}

export function getPromoDisplayStatus(row: {
  is_active?: boolean | null;
  deleted_at?: Date | string | null;
  valid_from?: Date | string | null;
  valid_until?: Date | string | null;
  max_uses?: number | null;
  used_count?: number | null;
}): PromoDisplayStatus {
  if (row.deleted_at != null) {
    return 'deleted';
  }
  if (row.is_active === false) {
    return 'inactive';
  }

  const now = Date.now();
  if (row.valid_from && new Date(row.valid_from).getTime() > now) {
    return 'scheduled';
  }
  if (row.valid_until && new Date(row.valid_until).getTime() < now) {
    return 'expired';
  }
  if (
    row.max_uses != null &&
    row.max_uses > 0 &&
    (row.used_count ?? 0) >= row.max_uses
  ) {
    return 'exhausted';
  }
  return 'active';
}
