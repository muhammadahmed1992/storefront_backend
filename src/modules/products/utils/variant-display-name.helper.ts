export interface VariantAttributeDisplayInput {
  attributeTypeName?: string | null;
  attributeValue?: string | null;
}

export function buildVariantDisplayName(
  productName: string,
  attributes: VariantAttributeDisplayInput[],
): string {
  const name = (productName ?? '').trim();
  const suffix = (attributes ?? [])
    .slice()
    .sort((a, b) =>
      (a.attributeTypeName ?? '').localeCompare(b.attributeTypeName ?? '', undefined, {
        sensitivity: 'base',
      }),
    )
    .map((a) => (a.attributeValue ?? '').trim())
    .filter(Boolean)
    .join(', ');

  return suffix ? `${name} — ${suffix}` : name;
}
