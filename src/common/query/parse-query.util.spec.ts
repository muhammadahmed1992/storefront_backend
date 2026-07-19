import { BadRequestException } from '@nestjs/common';
import {
  normalizeQueryRecord,
  parseQueryRecord,
  stripParsedQueryParams,
} from './parse-query.util';

describe('parseQueryRecord', () => {
  it('applies pagination defaults', () => {
    expect(parseQueryRecord({})).toMatchObject({
      page: 1,
      pageSize: 20,
      orderBy: null,
      where: { and: [], or: [] },
    });
  });

  it('parses pagination and sorting', () => {
    const parsed = parseQueryRecord({
      page: '2',
      pageSize: '50',
      sortBy: 'createdAt',
      sortDir: 'asc',
    });

    expect(parsed.page).toBe(2);
    expect(parsed.pageSize).toBe(50);
    expect(parsed.orderBy).toEqual({ field: 'createdAt', direction: 'asc' });
  });

  it('parses AND filters with nested fields', () => {
    const parsed = parseQueryRecord({
      filter: {
        name: { contains: 'milk' },
        brand: { name: { contains: 'Nestle' } },
        status: { eq: 'active' },
        price: { gte: '100', lte: '500' },
      },
    });

    expect(parsed.where.and).toEqual(
      expect.arrayContaining([
        { field: 'name', operator: 'contains', value: 'milk' },
        { field: 'brand.name', operator: 'contains', value: 'Nestle' },
        { field: 'status', operator: 'eq', value: 'active' },
        { field: 'price', operator: 'gte', value: 100 },
        { field: 'price', operator: 'lte', value: 500 },
      ]),
    );
  });

  it('parses OR groups', () => {
    const parsed = parseQueryRecord({
      filter: {
        or: {
          '0': { name: { contains: 'milk' } },
          '1': { sku: { contains: 'milk' } },
        },
      },
    });

    expect(parsed.where.or).toEqual([
      [{ field: 'name', operator: 'contains', value: 'milk' }],
      [{ field: 'sku', operator: 'contains', value: 'milk' }],
    ]);
  });

  it('coerces booleans, numbers, and in arrays', () => {
    const parsed = parseQueryRecord({
      filter: {
        isActive: { eq: 'true' },
        stock: { gt: '0' },
        id: { in: '1,2,3' },
      },
    });

    expect(parsed.where.and).toEqual(
      expect.arrayContaining([
        { field: 'isActive', operator: 'eq', value: true },
        { field: 'stock', operator: 'gt', value: 0 },
        { field: 'id', operator: 'in', value: [1, 2, 3] },
      ]),
    );
  });

  it('rejects invalid pageSize', () => {
    expect(() => parseQueryRecord({ pageSize: '0' })).toThrow(BadRequestException);
    expect(() => parseQueryRecord({ pageSize: '101' })).toThrow(BadRequestException);
  });

  it('rejects unsupported operators', () => {
    expect(() =>
      parseQueryRecord({ filter: { name: { like: 'milk' } } }),
    ).toThrow(BadRequestException);
  });

  it('parses flat bracket filter keys from axios-style query strings', () => {
    const parsed = parseQueryRecord({
      page: '1',
      pageSize: '12',
      sortBy: 'created_at',
      sortDir: 'desc',
      'filter[brandId][eq]': '17',
      status: 'active',
    });

    expect(parsed.page).toBe(1);
    expect(parsed.pageSize).toBe(12);
    expect(parsed.where.and).toContainEqual({
      field: 'brandId',
      operator: 'eq',
      value: 17,
    });
  });

  it('strips ParsedQuery keys for DTO validation', () => {
    expect(
      stripParsedQueryParams({
        page: '1',
        pageSize: '12',
        sortBy: 'created_at',
        sortDir: 'desc',
        'filter[brandId][eq]': '17',
        search: 'milk',
        status: 'active',
        purchasable: 'true',
      }),
    ).toEqual({
      status: 'active',
      purchasable: 'true',
    });
  });

  it('normalizes bracket filter keys into nested filter object', () => {
    expect(
      normalizeQueryRecord({
        'filter[brandId][eq]': '17',
        page: '1',
      }),
    ).toEqual({
      page: '1',
      filter: { brandId: { eq: '17' } },
    });
  });
});
