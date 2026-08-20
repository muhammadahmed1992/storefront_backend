/**
 * Reserved attribute type names that should not be used as product attributes.
 * Includes core fields, SEO metadata, and internal system attributes.
 */
export const RESERVED_ATTRIBUTE_TYPE_NAMES = new Set([
  // Pricing fields - core variant data
  'mrp',
  'tp',
  'price',
  'base_price',
  'sale_price',
  'selling_price',
  'trade_price',
]);

/**
 * SEO and internal attributes that should not be displayed as customer-facing specifications.
 * These are stored as attributes for dev/catalog convenience but are not product specifications.
 */
export const INTERNAL_ATTRIBUTE_TYPE_NAMES = new Set([
  'seo_meta_title',
  'seo_meta_description', 
  'seo_keywords',
  'seo_canonical_path',
  'tags',
]);

export function isReservedAttributeTypeName(name: string): boolean {
  return RESERVED_ATTRIBUTE_TYPE_NAMES.has(name.trim().toLowerCase().replace(/\s+/g, '_'));
}

/**
 * Check if an attribute is for internal/SEO use and should not be shown as a specification.
 */
export function isInternalAttributeTypeName(name: string): boolean {
  return INTERNAL_ATTRIBUTE_TYPE_NAMES.has(name.trim().toLowerCase().replace(/\s+/g, '_'));
}

/**
 * Check if an attribute should be excluded from customer-facing specifications.
 */
export function shouldExcludeFromSpecifications(name: string): boolean {
  return isReservedAttributeTypeName(name) || isInternalAttributeTypeName(name);
}
