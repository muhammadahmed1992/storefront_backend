import { needsProductPricingJoin } from './product-min-price.subquery';

describe('needsProductPricingJoin', () => {
  it('returns true when minPrice or maxPrice filters are present', () => {
    expect(
      needsProductPricingJoin({
        page: 1,
        pageSize: 20,
        orderBy: null,
        where: {
          and: [{ field: 'minPrice', operator: 'gte', value: 10 }],
          or: [],
        },
      }),
    ).toBe(true);
  });

  it('returns true when sorting by selling_price', () => {
    expect(
      needsProductPricingJoin({
        page: 1,
        pageSize: 20,
        orderBy: { field: 'selling_price', direction: 'asc' },
        where: { and: [], or: [] },
      }),
    ).toBe(true);
  });

  it('returns false for ordinary column filters and sorts', () => {
    expect(
      needsProductPricingJoin({
        page: 1,
        pageSize: 20,
        orderBy: { field: 'created_at', direction: 'desc' },
        where: {
          and: [{ field: 'categoryId', operator: 'eq', value: 1 }],
          or: [],
        },
      }),
    ).toBe(false);
  });
});
