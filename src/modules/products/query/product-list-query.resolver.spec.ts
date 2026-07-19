import { BadRequestException } from '@nestjs/common';
import { parseQueryRecord } from '@Common/query/parse-query.util';
import { resolveProductListQuery } from './product-list-query.resolver';

describe('resolveProductListQuery', () => {
  it('maps ParsedQuery filters and sort into execution context', () => {
    const pipeParsed = parseQueryRecord({
      page: '2',
      pageSize: '50',
      sortBy: 'name',
      sortDir: 'asc',
      filter: {
        categoryId: { eq: '3' },
        brandId: { eq: '5' },
        minPrice: { gte: '100' },
        maxPrice: { lte: '500' },
      },
    });

    const context = resolveProductListQuery(
      { search: ' milk ', purchasable: true },
      pipeParsed,
    );

    expect(context.search).toBe('milk');
    expect(context.lifecycleStatus).toBe('active');
    expect(context.offset).toBe(50);
    expect(context.parsedQuery).toMatchObject({
      page: 2,
      pageSize: 50,
      orderBy: { field: 'name', direction: 'asc' },
    });
    expect(context.parsedQuery.where.and).toEqual(
      expect.arrayContaining([
        { field: 'purchasable', operator: 'eq', value: true },
        { field: 'categoryId', operator: 'eq', value: 3 },
        { field: 'brandId', operator: 'eq', value: 5 },
        { field: 'minPrice', operator: 'gte', value: 100 },
        { field: 'maxPrice', operator: 'lte', value: 500 },
      ]),
    );
  });

  it('defaults sort to created_at desc', () => {
    const context = resolveProductListQuery({}, parseQueryRecord({}));
    expect(context.parsedQuery.orderBy).toEqual({
      field: 'created_at',
      direction: 'desc',
    });
    expect(context.offset).toBe(0);
  });

  it('maps lifecycle status from dto.status', () => {
    expect(resolveProductListQuery({ status: 'deleted' }).lifecycleStatus).toBe(
      'deleted',
    );
    expect(resolveProductListQuery({ isActive: false }).lifecycleStatus).toBe(
      'inactive',
    );
  });

  it('maps selling_price sort field to db column', () => {
    const context = resolveProductListQuery(
      {},
      parseQueryRecord({ sortBy: 'selling_price', sortDir: 'asc' }),
    );
    expect(context.parsedQuery.orderBy).toEqual({
      field: 'selling_price',
      direction: 'asc',
    });
  });

  it('rejects unsupported sort fields', () => {
    expect(() =>
      resolveProductListQuery({}, parseQueryRecord({ sortBy: 'abc' })),
    ).toThrow(BadRequestException);
    expect(() =>
      resolveProductListQuery({}, parseQueryRecord({ sortBy: 'abc' })),
    ).toThrow(/Unsupported sort field "abc"/);
  });

  it('rejects invalid sort direction', () => {
    expect(() =>
      resolveProductListQuery(
        {},
        parseQueryRecord({ sortBy: 'name', sortDir: 'sideways' }),
      ),
    ).toThrow(/sortDir must be either "asc" or "desc"/);
  });

  it('rejects unsupported pipe filter fields', () => {
    expect(() =>
      resolveProductListQuery(
        {},
        {
          page: 1,
          pageSize: 20,
          orderBy: null,
          where: {
            and: [{ field: 'unknown', operator: 'eq', value: 'x' }],
            or: [],
          },
        },
      ),
    ).toThrow(/Unsupported filter field "unknown"/);
  });

  it('rejects unsupported pipe filter fields in OR branches', () => {
    expect(() =>
      resolveProductListQuery(
        {},
        {
          page: 1,
          pageSize: 20,
          orderBy: null,
          where: {
            and: [],
            or: [[{ field: 'unknown', operator: 'eq', value: 'x' }]],
          },
        },
      ),
    ).toThrow(/Unsupported filter field "unknown"/);
  });
});
