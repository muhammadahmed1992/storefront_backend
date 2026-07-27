import { BadRequestException } from '@nestjs/common';
import { parseQueryRecord } from '@Common/query/parse-query.util';
import { resolveCategoryListQuery } from './category-list-query.resolver';

describe('resolveCategoryListQuery', () => {
  it('maps ParsedQuery pagination and search', () => {
    const context = resolveCategoryListQuery(
      {},
      parseQueryRecord({
        page: '2',
        pageSize: '24',
        sortBy: 'name',
        sortDir: 'asc',
        search: ' dairy ',
      }),
    );

    expect(context.search).toBe('dairy');
    expect(context.parsedQuery.page).toBe(2);
    expect(context.parsedQuery.pageSize).toBe(24);
    expect(context.parsedQuery.orderBy).toEqual({ field: 'name', direction: 'asc' });
    expect(context.lifecycleStatus).toBe('active');
  });

  it('defaults to display_order asc', () => {
    const context = resolveCategoryListQuery({}, parseQueryRecord({}));
    expect(context.parsedQuery.orderBy).toEqual({
      field: 'display_order',
      direction: 'asc',
    });
  });

  it('rejects invalid sort fields', () => {
    expect(() =>
      resolveCategoryListQuery({}, parseQueryRecord({ sortBy: 'abc' })),
    ).toThrow(BadRequestException);
  });
});
