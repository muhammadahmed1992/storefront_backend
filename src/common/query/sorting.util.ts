import { SortOrder } from './list-query.dto';

export interface ResolvedSort {
  field: string;
  order: SortOrder;
}

export function resolveSort(
  sortBy: string | undefined,
  sortDir: SortOrder | undefined,
  allowedFields: readonly string[],
  defaultField: string,
  defaultOrder: SortOrder = 'desc',
): ResolvedSort {
  const field =
    sortBy && allowedFields.includes(sortBy)
      ? sortBy
      : defaultField;

  const order: SortOrder =
    sortDir === 'asc' || sortDir === 'desc'
      ? sortDir
      : defaultOrder;

  return { field, order };
}
