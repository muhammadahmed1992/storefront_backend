import { computeFinalPrice, roundMoney } from './pricing.util';

describe('pricing.util', () => {
  it('computes discounted final price', () => {
    expect(computeFinalPrice(100, 10)).toBe(90);
  });

  it('ignores zero or null discount', () => {
    expect(computeFinalPrice(100, 0)).toBe(100);
    expect(computeFinalPrice(100, null)).toBe(100);
  });

  it('ignores discount when feature is disabled', () => {
    expect(computeFinalPrice(100, 20, { discountsEnabled: false })).toBe(100);
  });

  it('rounds money to two decimals', () => {
    expect(roundMoney(10.005)).toBe(10.01);
  });
});
