import { BadRequestException } from '@nestjs/common';
import { parseQueryRecord } from '@Common/query/parse-query.util';
import { resolveBrandListQuery } from './brand-list-query.resolver';

describe('resolveBrandListQuery', () => {
  it('maps search with default name asc sort', () => {
    const context = resolveBrandListQuery({ search: 'nestle' }, parseQueryRecord({}));
    expect(context.search).toBe('nestle');
    expect(context.parsedQuery.orderBy).toEqual({ field: 'name', direction: 'asc' });
  });

  it('rejects invalid sort fields', () => {
    expect(() =>
      resolveBrandListQuery({}, parseQueryRecord({ sortBy: 'invalid' })),
    ).toThrow(BadRequestException);
  });
});
