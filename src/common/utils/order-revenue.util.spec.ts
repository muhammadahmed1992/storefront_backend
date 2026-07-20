import {
  extractPromoCodeFromOrderNotes,
  isRevenueEligibleStatusId,
  promoUsageDeltaOnTransition,
  REVENUE_ELIGIBLE_STATUS_ID,
} from './order-revenue.util';
import { ORDER_STATUS_IDS } from './order-lifecycle';

describe('order-revenue.util', () => {
  describe('isRevenueEligibleStatusId', () => {
    it('only counts delivered/completed orders', () => {
      expect(REVENUE_ELIGIBLE_STATUS_ID).toBe(ORDER_STATUS_IDS.DELIVERED);
      expect(isRevenueEligibleStatusId(ORDER_STATUS_IDS.DELIVERED)).toBe(true);
      expect(isRevenueEligibleStatusId(ORDER_STATUS_IDS.PENDING)).toBe(false);
      expect(isRevenueEligibleStatusId(ORDER_STATUS_IDS.PROCESSING)).toBe(false);
      expect(isRevenueEligibleStatusId(ORDER_STATUS_IDS.CANCELLED)).toBe(false);
    });
  });

  describe('promoUsageDeltaOnTransition', () => {
    it('increments when order becomes completed', () => {
      expect(promoUsageDeltaOnTransition('processing', 'delivered')).toBe(1);
    });

    it('decrements when completed order is cancelled', () => {
      expect(promoUsageDeltaOnTransition('delivered', 'cancelled')).toBe(-1);
    });

    it('does not change promo usage for pending cancel', () => {
      expect(promoUsageDeltaOnTransition('pending', 'cancelled')).toBe(0);
    });
  });

  describe('extractPromoCodeFromOrderNotes', () => {
    it('parses promo code from checkout notes', () => {
      const notes = [
        'Payment: Cash on delivery',
        'Promo: SAVE10 (-50.00)',
        'Total: 450.00',
      ].join('\n');
      expect(extractPromoCodeFromOrderNotes(notes)).toBe('SAVE10');
    });

    it('returns null when no promo applied', () => {
      expect(extractPromoCodeFromOrderNotes('Total: 500.00')).toBeNull();
    });
  });
});
