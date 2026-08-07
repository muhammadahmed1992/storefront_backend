import { CatalogProduct } from '../catalog/catalog-product.types';
import { extractProductKind } from './category-mapper.util';

const SIBLING_MODIFIERS = [
  'Brightening',
  'Night',
  'Intensive',
  'Daily',
  'Repair',
  'Advanced',
  'Ultra',
  'Pure',
  'Gentle',
  'Hydrating',
  'Soothing',
  'Clarifying',
  'Balancing',
  'Renewing',
  'Restorative',
] as const;

function titleCase(value: string): string {
  return value
    .split(/\s+/)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join(' ');
}

function buildSiblingName(base: CatalogProduct, siblingIndex: number): string {
  const modifier = SIBLING_MODIFIERS[siblingIndex % SIBLING_MODIFIERS.length]!;
  const kind = extractProductKind(base.shortDescription);
  const prefix = base.name.trim();

  if (prefix.toLowerCase().includes(kind.toLowerCase())) {
    return titleCase(`${prefix} ${modifier}`);
  }

  return titleCase(`${prefix} ${modifier} ${kind}`);
}

function buildSiblingDescription(
  base: CatalogProduct,
  siblingName: string,
  modifier: string,
): string {
  const intro = `${siblingName} extends the ${base.brand} ${extractProductKind(base.shortDescription).toLowerCase()} line with a ${modifier.toLowerCase()} focus.`;
  return [intro, '', base.longDescription].join('\n').trim();
}

/** Generate a believable sibling product when the catalog is exhausted. */
export function generateSiblingProduct(
  base: CatalogProduct,
  siblingIndex: number,
): CatalogProduct {
  const modifier = SIBLING_MODIFIERS[siblingIndex % SIBLING_MODIFIERS.length]!;
  const name = buildSiblingName(base, siblingIndex);

  return {
    ...base,
    name,
    shortDescription: `${extractProductKind(base.shortDescription)} — ${modifier} formula`,
    longDescription: buildSiblingDescription(base, name, modifier),
    tags: [...new Set([...base.tags, modifier])],
    source: 'generated',
    catalogIndex: undefined,
  };
}

export function resolveCatalogProductDefinitions(
  catalog: CatalogProduct[],
  count: number,
): CatalogProduct[] {
  if (!catalog.length) {
    throw new Error('Catalog must contain at least one product.');
  }

  const results: CatalogProduct[] = [];
  for (let i = 0; i < count; i++) {
    if (i < catalog.length) {
      results.push(catalog[i]!);
      continue;
    }
    const base = catalog[i % catalog.length]!;
    const siblingIndex = Math.floor(i / catalog.length);
    results.push(generateSiblingProduct(base, siblingIndex));
  }
  return results;
}
