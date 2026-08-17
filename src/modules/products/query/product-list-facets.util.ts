import { ProductListExecutionContext } from './product-query.translator';

/** Removes facet-dimension filters so facet counts reflect the other dimensions. */
export function excludeFacetFilters(
  context: ProductListExecutionContext,
  excludeFields: string[],
): ProductListExecutionContext {
  const exclude = new Set(excludeFields);

  return {
    ...context,
    parsedQuery: {
      ...context.parsedQuery,
      where: {
        and: context.parsedQuery.where.and.filter((filter) => !exclude.has(filter.field)),
        or: context.parsedQuery.where.or
          .map((branch) => branch.filter((filter) => !exclude.has(filter.field)))
          .filter((branch) => branch.length > 0),
      },
    },
  };
}
