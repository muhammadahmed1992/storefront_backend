import { SetMetadata } from '@nestjs/common';

export const FEATURE_KEY = 'feature';

/**
 * @RequireFeature() decorator - Specifies which platform feature is required
 * 
 * Usage:
 * @RequireFeature('discounts')
 * @RequireFeature('promotions')
 * @RequireFeature('campaigns')
 * 
 * Must be used with FeatureGuard:
 * @UseGuards(JwtAuthGuard, FeatureGuard)
 * @RequireFeature('discounts')
 * async createDiscount() { ... }
 * 
 * Available features:
 * - discounts
 * - promotions
 * - campaigns
 */
export const RequireFeature = (feature: string) => SetMetadata(FEATURE_KEY, feature);
