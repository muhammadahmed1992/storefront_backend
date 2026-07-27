export interface VariantAttributeSkuInput {
  attributeTypeId: number;
  attributeValueId: number;
}

export function buildVariantSku(
  productSlug: string,
  attributes: VariantAttributeSkuInput[],
): string {
  const slug = sanitizeSegment(productSlug) || 'PRD';

  const parts = (attributes ?? [])
    .filter((a) => a.attributeTypeId > 0 && a.attributeValueId > 0)
    .sort((a, b) =>
      a.attributeTypeId !== b.attributeTypeId
        ? a.attributeTypeId - b.attributeTypeId
        : a.attributeValueId - b.attributeValueId,
    )
    .map((a) => `T${a.attributeTypeId}V${a.attributeValueId}`);

  const raw = parts.length === 0 ? `${slug}-STD` : `${slug}--${parts.join('-')}`;
  return sanitizeSku(raw);
}

function sanitizeSegment(value: string): string {
  const s = value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return s.length > 80 ? s.slice(0, 80) : s;
}

function sanitizeSku(value: string): string {
  const s = value.toUpperCase().replace(/[^A-Z0-9-]/g, '');
  if (!s) return 'SKU';
  return s.length > 120 ? s.slice(0, 120) : s;
}
