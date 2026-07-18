import { BadRequestException } from '@nestjs/common';
import { parseQueryRecord } from '@Common/query/parse-query.util';
import { resolveProductListQuery } from './product-list-query.resolver';

describe('resolveProductListQuery', () => {
  it('maps legacy DTO params into ParsedQuery filters', () => {
    const context = resolveProductListQuery({
      page: 2,
      limit: 50,
      sort: 'name',
      order: 'asc',
      categoryId: 3,
      brandId: 5,
      minPrice: 100,
      maxPrice: 500,
      purchasable: true,
      search: ' milk ',
    });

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
        { field: 'categoryId', operator: 'eq', value: 3 },
        { field: 'brandId', operator: 'eq', value: 5 },
        { field: 'minPrice', operator: 'gte', value: 100 },
        { field: 'maxPrice', operator: 'lte', value: 500 },
        { field: 'purchasable', operator: 'eq', value: true },
      ]),
    );
  });

  it('maps all documented legacy URL params', () => {
    const context = resolveProductListQuery({
      page: 2,
      limit: 24,
      sort: 'created_at',
      order: 'desc',
      search: 'milk',
      categoryId: 5,
      brandId: 3,
      status: 'deleted',
      purchasable: true,
      minPrice: 100,
      maxPrice: 500,
    });

    expect(context.parsedQuery.page).toBe(2);
    expect(context.parsedQuery.pageSize).toBe(24);
    expect(context.parsedQuery.orderBy).toEqual({
      field: 'created_at',
      direction: 'desc',
    });
    expect(context.search).toBe('milk');
    expect(context.lifecycleStatus).toBe('deleted');
    expect(context.offset).toBe(24);
  });

  it('defaults sort to created_at desc', () => {
    const context = resolveProductListQuery({});
    expect(context.parsedQuery.orderBy).toEqual({
      field: 'created_at',
      direction: 'desc',
    });
    expect(context.offset).toBe(0);
  });

  it('honors order without sort', () => {
    const context = resolveProductListQuery({ order: 'asc' });
    expect(context.parsedQuery.orderBy).toEqual({
      field: 'created_at',
      direction: 'asc',
    });
  });

  it('maps lifecycle status from dto.status', () => {
    expect(resolveProductListQuery({ status: 'deleted' }).lifecycleStatus).toBe(
      'deleted',
    );
    expect(resolveProductListQuery({ isActive: false }).lifecycleStatus).toBe(
      'inactive',
    );
  });

  it('maps selling_price alias to db column', () => {
    const context = resolveProductListQuery({
      sort: 'selling_price',
      order: 'asc',
    });
    expect(context.parsedQuery.orderBy).toEqual({
      field: 'selling_price',
      direction: 'asc',
    });
  });

  it('rejects unsupported sort fields', () => {
    expect(() => resolveProductListQuery({ sort: 'abc' })).toThrow(
      BadRequestException,
    );
    expect(() => resolveProductListQuery({ sort: 'abc' })).toThrow(
      /Unsupported sort field "abc"/,
    );
  });

  it('rejects invalid sort direction', () => {
    expect(() =>
      resolveProductListQuery({ sort: 'name', order: 'sideways' as 'asc' }),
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

  it('merges legacy and pipe filters', () => {
    const context = resolveProductListQuery(
      { categoryId: 1, page: 1, limit: 20 },
      {
        page: 1,
        pageSize: 20,
        orderBy: null,
        where: {
          and: [{ field: 'name', operator: 'contains', value: 'milk' }],
          or: [],
        },
      },
    );

    expect(context.parsedQuery.where.and).toEqual(
      expect.arrayContaining([
        { field: 'categoryId', operator: 'eq', value: 1 },
        { field: 'name', operator: 'contains', value: 'milk' },
      ]),
    );
  });

  it('uses pipe sortBy when legacy sort is absent', () => {
    const context = resolveProductListQuery(
      {},
      {
        page: 1,
        pageSize: 20,
        orderBy: { field: 'createdAt', direction: 'asc' },
        where: { and: [], or: [] },
      },
    );

    expect(context.parsedQuery.orderBy).toEqual({
      field: 'created_at',
      direction: 'asc',
    });
  });

  it('prefers legacy sort over pipe sortBy', () => {
    const context = resolveProductListQuery(
      { sort: 'name', order: 'desc' },
      {
        page: 1,
        pageSize: 20,
        orderBy: { field: 'createdAt', direction: 'asc' },
        where: { and: [], or: [] },
      },
    );

    expect(context.parsedQuery.orderBy).toEqual({
      field: 'name',
      direction: 'desc',
    });
  });

  it('ignores non-positive legacy categoryId and brandId', () => {
    const context = resolveProductListQuery({
      categoryId: 0,
      brandId: -1,
    });

    expect(context.parsedQuery.where.and).toEqual([]);
  });

  it('supports pipe filter syntax via ParsedQuery merge', () => {
    const pipeParsed = parseQueryRecord({
      filter: { name: { contains: 'milk' } },
      sortBy: 'createdAt',
      sortDir: 'asc',
    });

    const context = resolveProductListQuery({ limit: 24, page: 2 }, pipeParsed);

    expect(context.parsedQuery.where.and).toContainEqual({
      field: 'name',
      operator: 'contains',
      value: 'milk',
    });
    expect(context.parsedQuery.orderBy).toEqual({
      field: 'created_at',
      direction: 'asc',
    });
    expect(context.parsedQuery.page).toBe(2);
    expect(context.parsedQuery.pageSize).toBe(24);
  });
});
