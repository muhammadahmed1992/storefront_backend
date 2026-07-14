import { SortOrder } from './list-query.dto';

export interface ResolvedSort {
  field: string;
  order: SortOrder;
}

export function resolveSort(
  requestedField: string | undefined,
  requestedOrder: SortOrder | undefined,
  allowedFields: readonly string[],
  defaultField: string,
  defaultOrder: SortOrder = 'desc',
): ResolvedSort {
  const field =
    requestedField && allowedFields.includes(requestedField)
      ? requestedField
      : defaultField;

  const order: SortOrder =
    requestedOrder === 'asc' || requestedOrder === 'desc'
      ? requestedOrder
      : defaultOrder;

  return { field, order };
}
