import { computeProductAvailability } from './product-availability';

describe('product-availability', () => {
  it('requires at least one in-stock active variant to be purchasable', () => {
    const availability = computeProductAvailability(
      { is_active: true, deleted_at: null },
      [
        { is_active: true, stock_quantity: 0 },
        { is_active: true, stock_quantity: 5 },
      ],
    );

    expect(availability.isPurchasable).toBe(true);
  });

  it('is not purchasable when all active variants are out of stock', () => {
    const availability = computeProductAvailability(
      { is_active: true, deleted_at: null },
      [
        { is_active: true, stock_quantity: 0 },
        { is_active: false, stock_quantity: 10 },
      ],
    );

    expect(availability.isPurchasable).toBe(false);
  });
});
