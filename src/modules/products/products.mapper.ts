import { computeFinalPrice } from './utils/pricing.util';
import { buildVariantDisplayName } from './utils/variant-display-name.helper';

export function mapVariantRow(
  row: any,
  productFlags: { showMrp: boolean; discountEnabled: boolean; discountPercent: number | null },
  productName: string,
) {
  const price = Number(row.selling_price ?? row.price ?? 0);
  const tradePrice = row.trade_price != null ? Number(row.trade_price) : null;

  // Variant-level discount takes precedence over product-level
  const variantDiscountPercent = row.discount_percent != null ? Number(row.discount_percent) : null;
  const effectiveDiscountEnabled = variantDiscountPercent != null || productFlags.discountEnabled;
  const effectiveDiscountPercent = variantDiscountPercent ?? productFlags.discountPercent;

  const attrs = (row.attributes ?? []).map((a: any) => ({
    attributeTypeId: a.attribute_type_id,
    attributeTypeName: a.attribute_type_name,
    attributeValueId: a.attribute_value_id,
    attributeValue: a.attribute_value_display ?? a.value_string ?? a.value_text,
    value: a.value_string ?? a.value_text,
  }));

  return {
    id: row.id,
    productId: row.product_id,
    sku: row.sku,
    price,
    mrp: price,
    sellingPrice: price,
    tradePrice,
    trade_price: tradePrice,
    tp: tradePrice,
    stockQuantity: row.stock_quantity ?? 0,
    stock_quantity: row.stock_quantity ?? 0,
    isActive: row.is_active ?? true,
    is_active: row.is_active ?? true,
    showMrp: productFlags.showMrp,
    show_mrp: productFlags.showMrp,
    discountEnabled: effectiveDiscountEnabled,
    discount_enabled: effectiveDiscountEnabled,
    discountPercent: effectiveDiscountPercent,
    discount_percent: effectiveDiscountPercent,
    finalPrice: computeFinalPrice(
      price,
      effectiveDiscountEnabled,
      effectiveDiscountPercent,
    ),
    displayName: buildVariantDisplayName(productName, attrs),
    attributes: attrs,
    attrs,
    createdAt: row.created_at,
    created_at: row.created_at,
  };
}

export function mapProductDetail(product: any, variants: any[], extras: any) {
  const flags = {
    showMrp: product.show_mrp ?? false,
    discountEnabled: product.discount_enabled ?? false,
    discountPercent:
      product.discount_percent != null ? Number(product.discount_percent) : null,
  };

  const mappedVariants = variants.map((v) =>
    mapVariantRow({ ...v, attributes: extras.variantAttrs[v.id] ?? [] }, flags, product.name),
  );

  return {
    id: product.id,
    name: product.name,
    slug: product.slug,
    description: product.description,
    categoryId: product.category_id,
    category_id: product.category_id,
    categoryName: product.category_name,
    brandId: product.brand_id,
    brand_id: product.brand_id,
    brandName: product.brand_name,
    isActive: product.is_active,
    is_active: product.is_active,
    showMrp: flags.showMrp,
    show_mrp: flags.showMrp,
    discountEnabled: flags.discountEnabled,
    discount_enabled: flags.discountEnabled,
    discountPercent: flags.discountPercent,
    discount_percent: flags.discountPercent,
    createdAt: product.created_at,
    created_at: product.created_at,
    attributes: extras.productAttributes ?? [],
    images: (extras.images ?? []).map((img: any) => ({
      imageUrl: img.image_url,
      image_url: img.image_url,
      altText: img.alt_text,
      alt_text: img.alt_text,
      isPrimary: img.is_primary,
      is_primary: img.is_primary,
      displayOrder: img.display_order,
      display_order: img.display_order,
    })),
    ingredients: (extras.ingredients ?? []).map((ing: any) => ({
      ingredientId: ing.ingredient_id,
      ingredient_id: ing.ingredient_id,
      name: ing.ingredient_name,
      concentration: ing.concentration,
      displayOrder: ing.display_order,
      display_order: ing.display_order,
    })),
    variants: mappedVariants,
  };
}

export function mapProductListItem(row: any, variants: any[]) {
  return {
    id: row.id,
    name: row.name,
    slug: row.slug,
    categoryId: row.category_id,
    category_id: row.category_id,
    categoryName: row.category_name,
    brandId: row.brand_id,
    brand_id: row.brand_id,
    brandName: row.brand_name,
    isActive: row.is_active,
    is_active: row.is_active,
    discountEnabled: row.discount_enabled,
    discount_enabled: row.discount_enabled,
    primaryImageUrl: row.primary_image_url,
    primary_image_url: row.primary_image_url,
    variantCount: Number(row.variant_count ?? 0),
    variants: variants.map((v) => ({
      id: v.id,
      sku: v.sku,
      price: Number(v.selling_price),
      stockQuantity: v.stock_quantity,
    })),
  };
}
