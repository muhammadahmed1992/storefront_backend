/** Map a catalog product type label to a category hierarchy. */
export function resolveCategoryPath(productType: string): string[] {
  const lower = productType.toLowerCase();

  if (lower.includes('eye')) {
    return ['Skincare', 'Eye Care'];
  }
  if (lower.includes('toner') || lower.includes('tonique')) {
    return ['Skincare', 'Toners'];
  }
  if (
    lower.includes('gel') ||
    lower.includes('foam') ||
    lower.includes('micellar') ||
    lower.includes('cleans')
  ) {
    return ['Skincare', 'Cleansers'];
  }
  if (lower.includes('peel') || lower.includes('spot') || lower.includes('serum')) {
    return ['Skincare', 'Treatments'];
  }
  if (lower.includes('spf') || lower.includes('sun') || lower.includes('protect')) {
    return ['Skincare', 'Sun Care'];
  }
  if (lower.includes('cream') || lower.includes('moistur')) {
    return ['Skincare', 'Moisturizers'];
  }
  if (lower.includes('mask')) {
    return ['Skincare', 'Masks'];
  }
  if (lower.includes('shampoo')) {
    return ['Hair Care', 'Shampoos'];
  }

  return ['Skincare'];
}

export function extractProductKind(productType: string): string {
  const patterns = [
    /\bnight cream\b/i,
    /\bday cream\b/i,
    /\beye cream\b/i,
    /\bface cream\b/i,
    /\banti-acne\b[^.]*cream\b/i,
    /\bserum\b/i,
    /\btoner\b/i,
    /\btonique\b/i,
    /\bpeel\b/i,
    /\bmicellar\b/i,
    /\bfoam\b/i,
    /\bgel\b/i,
    /\bmask\b/i,
    /\bshampoo\b/i,
    /\bcream\b/i,
    /\blotion\b/i,
  ];

  for (const pattern of patterns) {
    const match = productType.match(pattern);
    if (match) {
      return match[0].replace(/\b\w/g, (c) => c.toUpperCase());
    }
  }

  const words = productType.trim().split(/\s+/);
  const last = words[words.length - 1] ?? 'Treatment';
  return last.charAt(0).toUpperCase() + last.slice(1).toLowerCase();
}
