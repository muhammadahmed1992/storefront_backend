const FALLBACK_PRODUCT_IMAGES = [
  'https://derma.pk/cdn/shop/files/Untitled-design-2024-11-02T224921.718_9b85a3b8-fac4-45b3-ab7c-d99d8309bda8.png?v=1752863786&width=990',
  'https://derma.pk/cdn/shop/files/PHARMACERIS_W_DEPIGMENT_TONIQUE_BRIGHTENING_DERMO_TONER_200_ML.jpg?v=1754503090&width=1646',
  'https://derma.pk/cdn/shop/files/PHARMACERIS_A_PURI_SENSILIUM_150_ML.jpg?v=1754576151&width=1646',
  'https://derma.pk/cdn/shop/files/PHARMACERIS-A-Lipo-Sensilium-Moisturizing-Face-Cream-50ml-2-1_4935cb38-b075-42ce-b99a-77a66dbcfdbb.webp?v=1754813105&width=713',
  'https://derma.pk/cdn/shop/files/PHARMACERIS-E-Emotopic-Special-Lipid-Replenishing-Cream-75ml-1.webp?v=1752849807&width=990',
  'https://derma.pk/cdn/shop/files/PHARMACERIS-T-Sebo-Moistatic-Mattifying-Face-Cream-50ml-1-1.webp?v=1752849934&width=990',
  'https://derma.pk/cdn/shop/files/PHARMACERIS-SPF-50-HYDRO-LIPID-MOISTURIZING-150-ML-1.webp?v=1752850268&width=990',
] as const;

/** Picks a fallback image from the catalog pool (stable per seed, spread across products). */
export function buildPlaceholderImageUrl(seed: string): string {
  const normalized = seed.trim().toLowerCase() || 'product';
  let hash = 0;
  for (let i = 0; i < normalized.length; i += 1) {
    hash = (hash * 31 + normalized.charCodeAt(i)) >>> 0;
  }
  return FALLBACK_PRODUCT_IMAGES[hash % FALLBACK_PRODUCT_IMAGES.length];
}

/** Always assigns one image from the dev catalog pool (ignores catalog URLs). */
export function resolveProductImages(productSlug: string): string[] {
  return [buildPlaceholderImageUrl(productSlug)];
}
