import { resolveCategoryPath } from '../utils/category-mapper.util';
import { CatalogProduct } from './catalog-product.types';

export interface RawCatalogJsonEntry {
  brand_name?: string;
  product_name?: string;
  product_type?: string;
  application_area?: string;
  active_ingredients?: string[];
  benefits?: string[];
  additional_info?: string[];
  real_image_link?: string;
  directions?: string[];
  warnings?: string[];
  tags?: string[];
}

function asStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.map((item) => String(item ?? '').trim()).filter(Boolean);
}

function isUsableImageUrl(url: string): boolean {
  const normalized = url.trim().toLowerCase();
  if (!normalized) return false;
  if (normalized === 'https://derma.pk' || normalized === 'derma.pk') return false;
  return (
    normalized.startsWith('http://') ||
    normalized.startsWith('https://') ||
    normalized.startsWith('/uploads/')
  );
}

function buildLongDescription(entry: RawCatalogJsonEntry): string {
  const parts: string[] = [];
  const productType = String(entry.product_type ?? '').trim();
  const applicationArea = String(entry.application_area ?? '').trim();

  if (productType) {
    parts.push(productType);
  }
  if (applicationArea) {
    parts.push(`Application area: ${applicationArea}.`);
  }

  const benefits = asStringArray(entry.benefits);
  if (benefits.length) {
    parts.push('', 'Benefits:', ...benefits.map((b) => `• ${b}`));
  }

  const ingredients = asStringArray(entry.active_ingredients);
  if (ingredients.length) {
    parts.push('', 'Active ingredients:', ingredients.join(', '));
  }

  const additional = asStringArray(entry.additional_info);
  if (additional.length) {
    parts.push('', 'Additional information:', ...additional.map((a) => `• ${a}`));
  }

  const directions = asStringArray(entry.directions);
  if (directions.length) {
    parts.push('', 'Directions:', ...directions.map((d) => `• ${d}`));
  }

  const warnings = asStringArray(entry.warnings);
  if (warnings.length) {
    parts.push('', 'Warnings:', ...warnings.map((w) => `• ${w}`));
  }

  return parts.join('\n').trim();
}

function deriveWarnings(entry: RawCatalogJsonEntry): string[] {
  const explicit = asStringArray(entry.warnings);
  if (explicit.length) return explicit;

  const derived: string[] = [];
  for (const info of asStringArray(entry.additional_info)) {
    const lower = info.toLowerCase();
    if (
      lower.includes('spf') ||
      lower.includes('nickel') ||
      lower.includes('fragrance free') ||
      lower.includes('patent')
    ) {
      derived.push(info);
    }
  }
  return derived;
}

function deriveDirections(entry: RawCatalogJsonEntry): string[] {
  const explicit = asStringArray(entry.directions);
  if (explicit.length) return explicit;

  const area = String(entry.application_area ?? 'face').trim();
  const type = String(entry.product_type ?? '').toLowerCase();

  if (type.includes('night cream') || type.includes('night')) {
    return [`Apply to ${area} in the evening on cleansed skin.`];
  }
  if (type.includes('day cream') || type.includes('spf')) {
    return [`Apply to ${area} in the morning as the last step of your routine.`];
  }
  if (type.includes('toner')) {
    return [`Apply to ${area} with a cotton pad after cleansing.`];
  }
  if (type.includes('cleans') || type.includes('gel') || type.includes('foam') || type.includes('micellar')) {
    return [`Massage onto damp ${area}, then rinse thoroughly.`];
  }
  if (type.includes('peel')) {
    return [`Apply a thin layer to ${area}. Follow with sunscreen during the day.`];
  }
  if (type.includes('eye')) {
    return [`Gently tap onto the eye contour area morning and/or evening.`];
  }
  if (type.includes('spot') || type.includes('gel')) {
    return [`Apply directly to affected areas once or twice daily.`];
  }

  return [`Apply to ${area} as directed.`];
}

function deriveTags(entry: RawCatalogJsonEntry): string[] {
  const tags = new Set<string>(asStringArray(entry.tags));
  const brand = String(entry.brand_name ?? '').trim();
  if (brand) tags.add(brand);

  const type = String(entry.product_type ?? '');
  for (const token of type.split(/[\s,/]+/)) {
    const cleaned = token.replace(/[^a-zA-Z0-9-]/g, '').trim();
    if (cleaned.length >= 3) tags.add(cleaned);
  }

  if (type.toLowerCase().includes('spf')) tags.add('SPF');
  if (type.toLowerCase().includes('retinol')) tags.add('Retinol');
  if (type.toLowerCase().includes('niacinamide')) tags.add('Niacinamide');

  return [...tags];
}

export function mapRawJsonEntryToCatalogProduct(
  entry: RawCatalogJsonEntry,
  index: number,
): CatalogProduct {
  const name = String(entry.product_name ?? '').trim();
  const productType = String(entry.product_type ?? '').trim();
  const brandName = String(entry.brand_name ?? 'Pharmaceris').trim();

  if (!name) {
    throw new Error(`Catalog entry at index ${index} is missing product_name.`);
  }
  if (!productType) {
    throw new Error(`Catalog entry "${name}" is missing product_type.`);
  }

  const categoryPath = resolveCategoryPath(productType);
  const imageUrl = String(entry.real_image_link ?? '').trim();
  const images = isUsableImageUrl(imageUrl) ? [imageUrl] : [];

  return {
    brandName,
    name,
    shortDescription: productType,
    longDescription: buildLongDescription(entry),
    category: categoryPath[categoryPath.length - 1] ?? 'Skincare',
    categoryPath,
    brand: brandName,
    ingredients: asStringArray(entry.active_ingredients),
    directions: deriveDirections(entry),
    warnings: deriveWarnings(entry),
    benefits: asStringArray(entry.benefits),
    images,
    tags: deriveTags(entry),
    applicationArea: String(entry.application_area ?? '').trim() || undefined,
    additionalInfo: asStringArray(entry.additional_info),
    source: 'catalog',
    catalogIndex: index,
  };
}
