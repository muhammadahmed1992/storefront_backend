import { mapRawJsonEntryToCatalogProduct } from './json-catalog.mapper';
import { resolveCategoryPath } from '../utils/category-mapper.util';
import {
  generateSiblingProduct,
  resolveCatalogProductDefinitions,
} from '../utils/sibling-product.generator';

describe('JsonCatalogMapper', () => {
  it('maps Pharmaceris JSON entries without inventing marketing copy', () => {
    const product = mapRawJsonEntryToCatalogProduct(
      {
        brand_name: 'Pharmaceris',
        product_name: 'DEPIGMENT-TONIQUE',
        product_type: 'Brightening Dermo-Toner',
        application_area: 'Face and eye area',
        active_ingredients: ['3.6% Glycolic Acid', 'Rainbow Algae Extract'],
        benefits: ['Skin brightening'],
        real_image_link: 'https://derma.pk',
      },
      0,
    );

    expect(product.name).toBe('DEPIGMENT-TONIQUE');
    expect(product.shortDescription).toBe('Brightening Dermo-Toner');
    expect(product.ingredients).toEqual(['3.6% Glycolic Acid', 'Rainbow Algae Extract']);
    expect(product.benefits).toEqual(['Skin brightening']);
    expect(product.images).toEqual([]);
    expect(product.categoryPath).toEqual(['Skincare', 'Toners']);
  });
});

describe('resolveCategoryPath', () => {
  it('routes eye products to Eye Care', () => {
    expect(resolveCategoryPath('Skin-Brightening Corrective Eye Cream')).toEqual([
      'Skincare',
      'Eye Care',
    ]);
  });
});

describe('SiblingProductGenerator', () => {
  const base = mapRawJsonEntryToCatalogProduct(
    {
      brand_name: 'Pharmaceris',
      product_name: 'Vitamin C Serum',
      product_type: 'Brightening Serum',
      active_ingredients: ['Vitamin C'],
      benefits: ['Brightens skin'],
    },
    0,
  );

  it('generates believable sibling names instead of numbered placeholders', () => {
    const sibling = generateSiblingProduct(base, 0);
    expect(sibling.name).toMatch(/Vitamin C/i);
    expect(sibling.name).not.toMatch(/Product \d+/i);
    expect(sibling.name).not.toMatch(/Demo Product/i);
    expect(sibling.source).toBe('generated');
  });

  it('continues after catalog exhaustion', () => {
    const catalog = [base];
    const results = resolveCatalogProductDefinitions(catalog, 5);
    expect(results).toHaveLength(5);
    expect(results[0]?.source).toBe('catalog');
    expect(results.slice(1).every((item) => item.source === 'generated')).toBe(true);
  });
});
