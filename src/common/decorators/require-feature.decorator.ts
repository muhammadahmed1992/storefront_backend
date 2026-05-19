import { SetMetadata } from '@nestjs/common';

export const FEATURE_KEY = 'feature';

/**
 * @RequireFeature() decorator - Specifies which platform feature is required
 * 
 * Usage:
 * @RequireFeature('discounts')
 * @RequireFeature('coupons')
 * @RequireFeature('campaigns')
 * 
 * Must be used with FeatureGuard:
 * @UseGuards(JwtAuthGuard, FeatureGuard)
 * @RequireFeature('discounts')
 * async createDiscount() { ... }
 * 
 * Available features:
 * - discounts
 * - coupons
 * - campaigns
 * - product_ingredients
 * - product_specifications
 * - reviews_ratings
 * - wishlist
 * - advanced_analytics
 */
export const RequireFeature = (feature: string) => SetMetadata(FEATURE_KEY, feature);
