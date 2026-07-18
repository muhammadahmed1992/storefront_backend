import { BadRequestException } from '@nestjs/common';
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

  it('defaults sort to created_at desc', () => {
    const context = resolveProductListQuery({});
    expect(context.parsedQuery.orderBy).toEqual({
      field: 'created_at',
      direction: 'desc',
    });
  });

  it('honors order without sort', () => {
    const context = resolveProductListQuery({ order: 'asc' });
    expect(context.parsedQuery.orderBy).toEqual({
      field: 'created_at',
      direction: 'asc',
    });
  });

  it('maps lifecycle status from dto.status', () => {
    const context = resolveProductListQuery({ status: 'deleted' });
    expect(context.lifecycleStatus).toBe('deleted');
  });

  it('rejects unsupported sort fields', () => {
    expect(() => resolveProductListQuery({ sort: 'unknown' })).toThrow(
      BadRequestException,
    );
  });

  it('merges pipe filters that are not legacy-mapped', () => {
    const context = resolveProductListQuery(
      { categoryId: 1 },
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
});
