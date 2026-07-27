# Products Module

## API (admin / pharmaceris frontend)

| Method | Path |
|--------|------|
| GET | `/api/products` |
| GET | `/api/products/:id` |
| POST | `/api/products` |
| PUT | `/api/products/:id` |
| DELETE | `/api/products/:id` |
| POST | `/api/products/bulk` |
| GET | `/api/products/:productId/variants` |
| POST | `/api/products/:productId/variants` |
| PUT | `/api/products/:productId/variants/:variantId` |
| DELETE | `/api/products/:productId/variants/:variantId` |

Admin save uses **nested** `POST` / `PUT` with full `variants[]` (not separate variant calls).

## Pricing fields

| API (camelCase) | DB column | Role |
|-----------------|-----------|------|
| `price` | `product_variants.selling_price` | Customer selling price |
| `tradePrice` | `product_variants.trade_price` | Distributor price |
| `showMrp` | `products.show_mrp` | UI flag |
| `discountEnabled` | `products.discount_enabled` | Enables % discount |
| `discountPercent` | `products.discount_percent` | Product-level % off selling price |
| `finalPrice` | *(computed)* | `price * (1 - discountPercent/100)` when enabled |

`@RequireFeature('discounts')` can wrap discount fields in a later pass.

## Variants

- SKU generated server-side (`VariantSkuBuilder` pattern).
- Attributes: `{ attributeTypeId, attributeValueId }` or `{ attributeTypeId, value }` (auto-creates `attribute_values`).
- Reserved type names: `price`, `mrp`, `tp`, etc. — use core price columns instead.

## Transactions

Create/update run in a single DB transaction: product → attributes → images → ingredients → variant sync.
