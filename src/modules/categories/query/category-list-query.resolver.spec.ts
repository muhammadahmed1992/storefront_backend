import { BadRequestException } from '@nestjs/common';
import { resolveCategoryListQuery } from './category-list-query.resolver';

describe('resolveCategoryListQuery', () => {
  it('maps legacy pagination and search', () => {
    const context = resolveCategoryListQuery({
      page: 2,
      limit: 24,
      search: ' dairy ',
      sort: 'name',
      order: 'asc',
    });

    expect(context.search).toBe('dairy');
    expect(context.parsedQuery.page).toBe(2);
    expect(context.parsedQuery.pageSize).toBe(24);
    expect(context.parsedQuery.orderBy).toEqual({ field: 'name', direction: 'asc' });
    expect(context.lifecycleStatus).toBe('active');
  });

  it('defaults to display_order asc', () => {
    const context = resolveCategoryListQuery({});
    expect(context.parsedQuery.orderBy).toEqual({
      field: 'display_order',
      direction: 'asc',
    });
  });

  it('rejects invalid sort fields', () => {
    expect(() => resolveCategoryListQuery({ sort: 'abc' })).toThrow(
      BadRequestException,
    );
  });
});
