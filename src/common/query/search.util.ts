export function normalizeSearchTerm(search?: string): string | undefined {
  const trimmed = search?.trim();
  return trimmed ? trimmed : undefined;
}

export function toIlikePattern(search: string): string {
  return `%${search}%`;
}

/** Apply ILIKE search when a non-empty term is present. */
export function applySearchFilter<T>(
  query: T,
  search: string | undefined,
  apply: (query: T, pattern: string) => T,
): T {
  const term = normalizeSearchTerm(search);
  if (!term) {
    return query;
  }
  return apply(query, toIlikePattern(term));
}
