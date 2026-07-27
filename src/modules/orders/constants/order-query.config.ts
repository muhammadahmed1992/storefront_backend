import { SortDirection } from '@Common/query/parsed-query.types';

/** Single source of truth for order list query capabilities. */
export const ORDER_QUERY_CONFIG = {
  defaultSort: {
    dbColumn: 'created_at',
    direction: 'desc' as SortDirection,
    tableAlias: 'o' as const,
  },
} as const satisfies {
  defaultSort: {
    dbColumn: string;
    direction: SortDirection;
    tableAlias: string;
  };
};

export const ORDER_LIST_SELECT = [
  'o.id',
  'o.order_number',
  'o.total_amount',
  'o.status_id',
  'o.notes',
  'o.currency_code',
  'o.created_at',
  'o.updated_at',
  'u.first_name',
  'u.phone',
  'u.email',
  'os.status as status_label',
] as const;
