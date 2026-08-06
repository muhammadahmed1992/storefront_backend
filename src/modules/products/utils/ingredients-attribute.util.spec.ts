import {
  attributesExcludingIngredients,
  extractIngredientsFromAttributes,
  formatIngredientsAttributeValue,
  parseIngredientsAttributeValue,
} from './ingredients-attribute.util';

describe('ingredients-attribute.util', () => {
  it('parses newline-separated ingredient values', () => {
    expect(parseIngredientsAttributeValue('Water\nGlycerin\nNiacinamide')).toEqual([
      { name: 'Water', concentration: null, displayOrder: 1, display_order: 1 },
      { name: 'Glycerin', concentration: null, displayOrder: 2, display_order: 2 },
      { name: 'Niacinamide', concentration: null, displayOrder: 3, display_order: 3 },
    ]);
  });

  it('extracts ingredients from the Ingredients product attribute', () => {
    const ingredients = extractIngredientsFromAttributes([
      { attributeTypeName: 'Tags', attributeValue: 'SPF' },
      { attributeTypeName: 'Ingredients', attributeValue: 'Water, Glycerin' },
    ]);

    expect(ingredients).toEqual([
      { name: 'Water', concentration: null, displayOrder: 1, display_order: 1 },
      { name: 'Glycerin', concentration: null, displayOrder: 2, display_order: 2 },
    ]);
  });

  it('excludes the Ingredients attribute from generic attribute lists', () => {
    const attributes = attributesExcludingIngredients([
      { attributeTypeName: 'Tags', attributeValue: 'SPF' },
      { attributeTypeName: 'Ingredients', attributeValue: 'Water' },
    ]);

    expect(attributes).toHaveLength(1);
    expect(attributes[0]?.attributeTypeName).toBe('Tags');
  });

  it('formats ingredient arrays for attribute storage', () => {
    expect(formatIngredientsAttributeValue(['Water', 'Glycerin'])).toBe('Water\nGlycerin');
  });
});
