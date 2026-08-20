import { computeFinalPrice } from './utils/pricing.util';
import { buildVariantDisplayName } from './utils/variant-display-name.helper';
import { getCatalogLifecycleStatus } from '@Common/utils/catalog-lifecycle';
import { computeProductAvailability } from '@Common/utils/product-availability';
import { extractIngredientsFromAttributes } from './utils/ingredients-attribute.util';
import { shouldExcludeFromSpecifications } from './constants/reserved-attribute-names';

export interface ProductDisplayFlags {
  showMrp: boolean;
  /** When false, variant discount fields are omitted from API responses. */
  discountsEnabled?: boolean;
}

export function mapVariantRow(
  row: any,
  productFlags: ProductDisplayFlags,
  productName: string,
) {
  const price = Number(row.selling_price ?? row.price ?? 0);
  const tradePrice = row.trade_price != null ? Number(row.trade_price) : null;

  const discountsEnabled = productFlags.discountsEnabled !== false;
  const rawDiscountPercent =
    row.discount_percent != null ? Number(row.discount_percent) : null;
  const variantDiscountPercent = discountsEnabled ? rawDiscountPercent : null;
  const hasDiscount =
    variantDiscountPercent != null && variantDiscountPercent > 0;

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
    discountEnabled: hasDiscount,
    discount_enabled: hasDiscount,
    discountPercent: variantDiscountPercent,
    discount_percent: variantDiscountPercent,
    finalPrice: computeFinalPrice(price, variantDiscountPercent, { discountsEnabled }),
    displayName: buildVariantDisplayName(productName, attrs),
    attributes: attrs,
    attrs,
    createdAt: row.created_at,
    created_at: row.created_at,
  };
}

/**
 * Maps a product attribute row from DB.
 * Does NOT filter - filtering happens at the mapper level.
 */
function mapProductAttributeRow(row: any) {
  const value =
    row.attribute_value ??
    row.value_string ??
    row.value_text ??
    (row.value_number != null ? String(row.value_number) : null) ??
    (row.value_boolean != null ? String(row.value_boolean) : null);

  return {
    attributeTypeId: row.attribute_type_id,
    attributeTypeName: row.attribute_name,
    attributeValueId: row.attribute_value_id,
    attributeValue: value,
    value,
  };
}

export function mapProductDetail(
  product: any,
  variants: any[],
  extras: any,
  options?: { discountsEnabled?: boolean },
) {
  const flags: ProductDisplayFlags = {
    showMrp: product.show_mrp ?? false,
    discountsEnabled: options?.discountsEnabled,
  };

  const mappedVariants = variants.map((v) =>
    mapVariantRow({ ...v, attributes: extras.variantAttrs[v.id] ?? [] }, flags, product.name),
  );

  const status = getCatalogLifecycleStatus(product.is_active, product.deleted_at ?? null);
  const availability = computeProductAvailability(product, variants);

  // Map all attributes from DB
  const mappedAttributes = (extras.productAttributes ?? []).map(mapProductAttributeRow);
  
  // Extract ingredients first (from special "Ingredients" attribute)
  const ingredients = extractIngredientsFromAttributes(mappedAttributes);
  
  // Filter to customer-facing specifications only:
  // - Exclude "Ingredients" (shown separately)
  // - Exclude SEO attributes (seo_meta_title, seo_keywords, etc.)
  // - Exclude Tags (internal categorization)
  // - Exclude reserved/pricing attributes
  const publicAttributes = mappedAttributes.filter((attr: any) => {
    const name = attr.attributeTypeName;
    if (!name) return false;
    
    // Check if it's the special Ingredients attribute
    const isIngredient = name.toLowerCase() === 'ingredients';
    if (isIngredient) return false;
    
    // Check if it's an internal/SEO attribute
    if (shouldExcludeFromSpecifications(name)) return false;
    
    return true;
  });

  return {
    id: product.id,
    name: product.name,
    slug: product.slug,
    description: product.description,
    categoryId: product.category_id,
    category_id: product.category_id,
    categoryName: product.category_name,
    categorySlug: product.category_slug ?? null,
    category_slug: product.category_slug ?? null,
    brandId: product.brand_id,
    brand_id: product.brand_id,
    brandName: product.brand_name,
    brandSlug: product.brand_slug ?? null,
    brand_slug: product.brand_slug ?? null,
    isActive: product.is_active,
    is_active: product.is_active,
    deleted_at: product.deleted_at ?? null,
    status,
    activeVariantCount: availability.activeVariantCount,
    hasActiveVariants: availability.hasActiveVariants,
    noActiveVariants: availability.noActiveVariants,
    isPurchasable: availability.isPurchasable,
    showMrp: flags.showMrp,
    show_mrp: flags.showMrp,
    createdAt: product.created_at,
    created_at: product.created_at,
    attributes: publicAttributes,
    /** Full product attribute set for admin editing (includes SEO, ingredients, tags, etc.). */
    allAttributes: mappedAttributes,
    all_attributes: mappedAttributes,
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
    ingredients: ingredients.map((ing) => ({
      name: ing.name,
      concentration: ing.concentration,
      displayOrder: ing.displayOrder,
      display_order: ing.display_order,
    })),
    variants: mappedVariants,
  };
}

export function mapProductListItem(
  row: any,
  variants: any[],
  options?: { discountsEnabled?: boolean },
) {
  const status = getCatalogLifecycleStatus(row.is_active, row.deleted_at ?? null);
  const availability = computeProductAvailability(row, variants);
  const showMrp = row.show_mrp ?? false;
  const discountsEnabled = options?.discountsEnabled !== false;

  const mappedVariants = variants.map((v) => {
    const price = Number(v.selling_price);
    const rawDiscountPercent =
      v.discount_percent != null ? Number(v.discount_percent) : null;
    const discountPercent = discountsEnabled ? rawDiscountPercent : null;
    const finalPrice = computeFinalPrice(price, discountPercent, { discountsEnabled });
    return {
      id: v.id,
      sku: v.sku,
      price,
      sellingPrice: price,
      finalPrice,
      discountPercent,
      discountEnabled: discountPercent != null && discountPercent > 0,
      stockQuantity: v.stock_quantity,
      isActive: v.is_active !== false,
      is_active: v.is_active !== false,
    };
  });

  return {
    id: row.id,
    name: row.name,
    slug: row.slug,
    categoryId: row.category_id,
    category_id: row.category_id,
    categoryName: row.category_name,
    categorySlug: row.category_slug ?? null,
    category_slug: row.category_slug ?? null,
    brandId: row.brand_id,
    brand_id: row.brand_id,
    brandName: row.brand_name,
    brandSlug: row.brand_slug ?? null,
    brand_slug: row.brand_slug ?? null,
    isActive: row.is_active,
    is_active: row.is_active,
    deleted_at: row.deleted_at ?? null,
    status,
    showMrp,
    show_mrp: showMrp,
    activeVariantCount: availability.activeVariantCount,
    hasActiveVariants: availability.hasActiveVariants,
    noActiveVariants: availability.noActiveVariants,
    isPurchasable: availability.isPurchasable,
    primaryImageUrl: row.primary_image_url,
    primary_image_url: row.primary_image_url,
    averageRating: Number(row.average_rating ?? 0),
    average_rating: Number(row.average_rating ?? 0),
    reviewCount: Number(row.review_count ?? 0),
    review_count: Number(row.review_count ?? 0),
    variantCount: Number(row.variant_count ?? 0),
    variants: mappedVariants,
  };
}
