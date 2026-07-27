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

function variantStock(variant: { stock_quantity?: number | null; stockQuantity?: number | null }): number {
  return Number(variant.stock_quantity ?? variant.stockQuantity ?? 0);
}

export function computeProductAvailability(
  product: { is_active?: boolean | null; deleted_at?: Date | string | null },
  variants: Array<{
    is_active?: boolean | null;
    stock_quantity?: number | null;
    stockQuantity?: number | null;
  }>,
): ProductAvailabilityFields {
  const activeVariants = variants.filter((v) => v.is_active !== false);
  const activeVariantCount = activeVariants.length;
  const hasActiveVariants = activeVariantCount > 0;
  const hasInStockVariant = activeVariants.some((v) => variantStock(v) > 0);
  const isArchived = product.deleted_at != null;
  const isBusinessActive = product.is_active === true;

  return {
    activeVariantCount,
    hasActiveVariants,
    noActiveVariants: !isArchived && isBusinessActive && !hasActiveVariants,
    isPurchasable: isBusinessActive && !isArchived && hasActiveVariants && hasInStockVariant,
  };
}
