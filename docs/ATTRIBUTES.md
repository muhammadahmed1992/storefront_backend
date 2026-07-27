# Dynamic Attributes

## attribute_types

Defines the schema tenants use for products.

| Field | Purpose |
|-------|---------|
| `slug` | Stable key per tenant (`volume`, `spf-rating`) |
| `data_type` | `text`, `number`, `boolean`, `select`, `textarea` |
| `is_required` | Validation hint for product writes (Phase 2) |
| `creates_variants` | When true, attribute participates in variant matrix |
| `min_length` / `max_length` | For `text` and `textarea` |
| `min_value` / `max_value` | For `number` |
| `category_id` | Optional scope; null = global |

## attribute_values

Predefined options when `data_type = select`.

## product_attributes

Product-level EAV (not variant-level). One row per `(product_id, attribute_type_id)`.

Value columns: `value_string`, `value_number`, `value_boolean`, `value_text`, optional `attribute_value_id` for select.

Variant-level values remain in `product_variant_attribute_values` (Products module, Phase 2).

## Validation

`AttributesService` calls `validateAttributeTypeRules()` on create/update to enforce type-specific constraints.
