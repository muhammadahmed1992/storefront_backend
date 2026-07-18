import { BadRequestException } from '@nestjs/common';
import { resolveBrandListQuery } from './brand-list-query.resolver';

describe('resolveBrandListQuery', () => {
  it('maps legacy params with default name asc sort', () => {
    const context = resolveBrandListQuery({ search: 'nestle' });
    expect(context.search).toBe('nestle');
    expect(context.parsedQuery.orderBy).toEqual({ field: 'name', direction: 'asc' });
  });

  it('rejects invalid sort fields', () => {
    expect(() => resolveBrandListQuery({ sort: 'invalid' })).toThrow(
      BadRequestException,
    );
  });
});
