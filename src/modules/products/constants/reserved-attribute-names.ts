/** Pricing is core variant fields — not dynamic attribute types. */
export const RESERVED_ATTRIBUTE_TYPE_NAMES = new Set([
  'mrp',
  'tp',
  'price',
  'base_price',
  'sale_price',
  'selling_price',
  'trade_price',
]);

export function isReservedAttributeTypeName(name: string): boolean {
  return RESERVED_ATTRIBUTE_TYPE_NAMES.has(name.trim().toLowerCase().replace(/\s+/g, '_'));
}
