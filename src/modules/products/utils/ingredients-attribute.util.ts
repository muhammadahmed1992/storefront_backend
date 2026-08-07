export const INGREDIENTS_ATTRIBUTE_NAME = 'Ingredients';
export const INGREDIENTS_ATTRIBUTE_SLUG = 'ingredients';

export interface MappedProductIngredient {
  name: string;
  concentration: string | null;
  displayOrder: number;
  display_order: number;
}

function isIngredientsAttribute(attribute: {
  attributeTypeName?: string | null;
  attribute_type_name?: string | null;
  name?: string | null;
}): boolean {
  const label = String(
    attribute.attributeTypeName ??
      attribute.attribute_type_name ??
      attribute.name ??
      '',
  )
    .trim()
    .toLowerCase();
  return label === INGREDIENTS_ATTRIBUTE_SLUG || label === INGREDIENTS_ATTRIBUTE_NAME.toLowerCase();
}

export function parseIngredientsAttributeValue(value: string): MappedProductIngredient[] {
  const normalized = value.trim();
  if (!normalized) return [];

  const parts = normalized.includes('\n')
    ? normalized.split('\n')
    : normalized.split(',');

  return parts
    .map((part) => part.trim())
    .filter(Boolean)
    .map((entry, index) => ({
      name: entry,
      concentration: null,
      displayOrder: index + 1,
      display_order: index + 1,
    }));
}

export function extractIngredientsFromAttributes(
  attributes: Array<Record<string, unknown>>,
): MappedProductIngredient[] {
  const ingredientsAttribute = attributes.find((attribute) => isIngredientsAttribute(attribute));
  if (!ingredientsAttribute) return [];

  const rawValue = String(
    ingredientsAttribute.attributeValue ??
      ingredientsAttribute.value ??
      ingredientsAttribute.valueText ??
      ingredientsAttribute.value_text ??
      ingredientsAttribute.valueString ??
      ingredientsAttribute.value_string ??
      '',
  );

  return parseIngredientsAttributeValue(rawValue);
}

export function attributesExcludingIngredients<T extends Record<string, unknown>>(
  attributes: T[],
): T[] {
  return attributes.filter((attribute) => !isIngredientsAttribute(attribute));
}

export function formatIngredientsAttributeValue(ingredients: string[]): string {
  return ingredients.map((entry) => entry.trim()).filter(Boolean).join('\n');
}
