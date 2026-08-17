import { excludeFacetFilters } from './product-list-facets.util';
import { ProductListExecutionContext } from './product-query.translator';

describe('excludeFacetFilters', () => {
  const baseContext: ProductListExecutionContext = {
    parsedQuery: {
      page: 1,
      pageSize: 24,
      where: {
        and: [
          { field: 'categoryId', operator: 'eq', value: 3 },
          { field: 'brandId', operator: 'in', value: [1, 2] },
          { field: 'minPrice', operator: 'gte', value: 10 },
        ],
        or: [],
      },
      orderBy: null,
    },
    search: undefined,
    lifecycleStatus: 'active',
    offset: 0,
    runtime: { tenantId: 1, discountsEnabled: true },
  };

  it('removes only the requested facet fields from AND filters', () => {
    const categoryContext = excludeFacetFilters(baseContext, ['categoryId']);

    expect(categoryContext.parsedQuery.where.and).toEqual([
      { field: 'brandId', operator: 'in', value: [1, 2] },
      { field: 'minPrice', operator: 'gte', value: 10 },
    ]);
  });

  it('removes brand filters when computing category facets', () => {
    const brandContext = excludeFacetFilters(baseContext, ['brandId']);

    expect(brandContext.parsedQuery.where.and).toEqual([
      { field: 'categoryId', operator: 'eq', value: 3 },
      { field: 'minPrice', operator: 'gte', value: 10 },
    ]);
  });
});
