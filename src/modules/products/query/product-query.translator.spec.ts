import {
  applyProductListFilters,
  applyProductListOrderBy,
  ProductListExecutionContext,
} from './product-query.translator';
import { needsProductPricingJoin } from './product-min-price.subquery';

function createMockQuery() {
  type MockQuery = {
    where: jest.Mock<MockQuery, [unknown?, ...unknown[]]>;
    orderBy: jest.Mock<MockQuery, [unknown?, ...unknown[]]>;
    leftJoin: jest.Mock<MockQuery, [unknown?, ...unknown[]]>;
  };

  const query: MockQuery = {
    where: jest.fn(),
    orderBy: jest.fn(),
    leftJoin: jest.fn(),
  };

  query.where.mockImplementation(() => query);
  query.orderBy.mockImplementation(() => query);
  query.leftJoin.mockImplementation(() => query);
  return query;
}

function createContext(
  overrides: Partial<ProductListExecutionContext> = {},
): ProductListExecutionContext {
  return {
    parsedQuery: {
      page: 1,
      pageSize: 20,
      orderBy: { field: 'created_at', direction: 'desc' },
      where: { and: [], or: [] },
    },
    lifecycleStatus: 'active',
    offset: 0,
    runtime: { tenantId: 1, discountsEnabled: true },
    ...overrides,
  };
}

describe('applyProductListFilters', () => {
  it('does not apply orderBy (safe for COUNT queries)', () => {
    const query = createMockQuery();
    applyProductListFilters(query, createContext());

    expect(query.orderBy).not.toHaveBeenCalled();
  });

  it('applies search across configured searchable columns', () => {
    const query = createMockQuery();
    applyProductListFilters(query, createContext({ search: 'milk' }));

    expect(query.where).toHaveBeenCalled();
  });

  it('joins pricing subquery for effective price filters', () => {
    const query = createMockQuery();
    applyProductListFilters(
      query,
      createContext({
        parsedQuery: {
          page: 1,
          pageSize: 20,
          orderBy: null,
          where: {
            and: [{ field: 'minPrice', operator: 'gte', value: 100 }],
            or: [],
          },
        },
      }),
    );

    expect(query.leftJoin).toHaveBeenCalledTimes(1);
  });

  it('joins pricing subquery when only price sort is requested', () => {
    const context = createContext({
      parsedQuery: {
        page: 1,
        pageSize: 20,
        orderBy: { field: 'selling_price', direction: 'asc' },
        where: { and: [], or: [] },
      },
    });

    expect(needsProductPricingJoin(context.parsedQuery)).toBe(true);

    const query = createMockQuery();
    applyProductListFilters(query, context);
    expect(query.leftJoin).toHaveBeenCalledTimes(1);
  });

  it('joins sales-count subquery when sorting by sales_count', () => {
    const context = createContext({
      parsedQuery: {
        page: 1,
        pageSize: 20,
        orderBy: { field: 'sales_count', direction: 'desc' },
        where: { and: [], or: [] },
      },
    });

    const query = createMockQuery();
    applyProductListFilters(query, context);
    expect(query.leftJoin).toHaveBeenCalledTimes(1);
  });
});

describe('applyProductListOrderBy', () => {
  it('applies column sort on data query', () => {
    const query = createMockQuery();
    applyProductListOrderBy(
      query,
      createContext({
        parsedQuery: {
          page: 1,
          pageSize: 20,
          orderBy: { field: 'name', direction: 'asc' },
          where: { and: [], or: [] },
        },
      }),
    );

    expect(query.orderBy).toHaveBeenCalledWith('p.name', 'asc');
  });

  it('sorts by joined min effective price column', () => {
    const query = createMockQuery();
    applyProductListOrderBy(
      query,
      createContext({
        parsedQuery: {
          page: 1,
          pageSize: 20,
          orderBy: { field: 'selling_price', direction: 'asc' },
          where: { and: [], or: [] },
        },
      }),
    );

    expect(query.orderBy).toHaveBeenCalledWith('pp.min_effective_price', 'asc');
  });

  it('sorts by joined sales count column', () => {
    const query = createMockQuery();
    applyProductListOrderBy(
      query,
      createContext({
        parsedQuery: {
          page: 1,
          pageSize: 20,
          orderBy: { field: 'sales_count', direction: 'desc' },
          where: { and: [], or: [] },
        },
      }),
    );

    expect(query.orderBy).toHaveBeenCalledTimes(2);
    expect(query.orderBy).toHaveBeenNthCalledWith(
      1,
      expect.anything(),
      'desc',
    );
    expect(query.orderBy).toHaveBeenNthCalledWith(2, 'p.created_at', 'desc');
  });
});

describe('applyProductListFilters validation', () => {
  it('rejects unsupported filter fields', () => {
    const query = createMockQuery();
    expect(() =>
      applyProductListFilters(
        query,
        createContext({
          parsedQuery: {
            page: 1,
            pageSize: 20,
            orderBy: null,
            where: {
              and: [{ field: 'unknown', operator: 'eq', value: 'x' }],
              or: [],
            },
          },
        }),
      ),
    ).toThrow(/Unsupported filter field "unknown"/);
  });

  it('rejects wrong operator for minPrice', () => {
    const query = createMockQuery();
    expect(() =>
      applyProductListFilters(
        query,
        createContext({
          parsedQuery: {
            page: 1,
            pageSize: 20,
            orderBy: null,
            where: {
              and: [{ field: 'minPrice', operator: 'eq', value: 100 }],
              or: [],
            },
          },
        }),
      ),
    ).toThrow(/minPrice filter only supports operator "gte"/);
  });
});
