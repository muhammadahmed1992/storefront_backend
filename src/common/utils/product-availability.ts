/**
 * Product / variant availability helpers.
 * Product.is_active = business visibility; variant.is_active = SKU availability.
 */

export interface ProductAvailabilityFields {
  activeVariantCount: number;
  hasActiveVariants: boolean;
  noActiveVariants: boolean;
  isPurchasable: boolean;
}

export function computeProductAvailability(
  product: { is_active?: boolean | null; deleted_at?: Date | string | null },
  variants: Array<{ is_active?: boolean | null }>,
): ProductAvailabilityFields {
  const activeVariantCount = variants.filter((v) => v.is_active !== false).length;
  const hasActiveVariants = activeVariantCount > 0;
  const isArchived = product.deleted_at != null;
  const isBusinessActive = product.is_active === true;

  return {
    activeVariantCount,
    hasActiveVariants,
    noActiveVariants: !isArchived && isBusinessActive && !hasActiveVariants,
    isPurchasable: isBusinessActive && !isArchived && hasActiveVariants,
  };
}
