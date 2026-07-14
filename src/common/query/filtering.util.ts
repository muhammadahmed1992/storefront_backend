type WhereCapable<T> = T & {
  where: (...args: unknown[]) => T;
};

/** Apply equality filter when value is defined (non-null). */
export function applyEqFilter<T, V>(
  query: T,
  column: string,
  value: V | undefined | null,
): T {
  if (value === undefined || value === null) {
    return query;
  }
  return (query as WhereCapable<T>).where(column, '=', value);
}

/** Apply equality filter when numeric value is a positive integer. */
export function applyPositiveIntFilter<T>(
  query: T,
  column: string,
  value: number | undefined,
): T {
  if (value === undefined || !Number.isInteger(value) || value <= 0) {
    return query;
  }
  return applyEqFilter(query, column, value);
}

/** Apply boolean filter when value is explicitly true or false. */
export function applyBooleanFilter<T>(
  query: T,
  column: string,
  value: boolean | undefined,
): T {
  if (value === undefined) {
    return query;
  }
  return applyEqFilter(query, column, value);
}
