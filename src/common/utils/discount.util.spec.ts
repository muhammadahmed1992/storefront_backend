import { computeDiscountAmount, assertPositiveDiscount } from './discount.util';

describe('discount.util', () => {
  it('computes percentage discount', () => {
    expect(computeDiscountAmount(100, 'percent', 10).discountAmount).toBe(10);
  });

  it('computes fixed discount capped at subtotal', () => {
    expect(computeDiscountAmount(50, 'fixed_amount', 80).discountAmount).toBe(50);
  });

  it('rejects zero discount for active campaigns', () => {
    expect(() => assertPositiveDiscount('percent', 0, true)).toThrow(
      'discount value must be greater than zero',
    );
  });
});





