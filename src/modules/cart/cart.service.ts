import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { CartRepository, CartItemRow } from './cart.repository';

export interface CartItemResponse {
  id: number;
  productId: number;
  variantId: number;
  quantity: number;
  product: {
    id: number;
    name: string;
    slug: string | null;
    brandSlug: string | null;
  };
  variant: {
    id: number;
    sku: string;
  };
  image: string | null;
}

export interface CartResponse {
  items: CartItemResponse[];
  itemCount: number;
}

function mapCartItem(row: CartItemRow): CartItemResponse {
  return {
    id: row.id,
    productId: row.product_id,
    variantId: row.variant_id,
    quantity: row.quantity,
    product: {
      id: row.product_id,
      name: row.product_name,
      slug: row.product_slug,
      brandSlug: row.brand_slug,
    },
    variant: {
      id: row.variant_id,
      sku: row.variant_sku,
    },
    image: row.product_image,
  };
}

@Injectable()
export class CartService {
  constructor(private readonly repository: CartRepository) {}

  async getCart(userId: number): Promise<CartResponse> {
    const items = await this.repository.findByUser(userId);
    return this.toResponse(items);
  }

  async addItem(
    userId: number,
    productId: number,
    quantity: number,
    variantId?: number,
  ): Promise<CartResponse> {
    if (quantity < 1) {
      throw new BadRequestException('Quantity must be at least 1.');
    }

    const available = await this.repository.isProductAvailable(productId);
    if (!available) {
      throw new BadRequestException('This product is unavailable.');
    }

    const variant = await this.repository.resolveVariant(productId, variantId);
    if (!variant) {
      if (variantId) {
        throw new BadRequestException(
          'The selected variant does not belong to this product.',
        );
      }
      throw new BadRequestException('Variant selection is required.');
    }

    if (!variant.is_active) {
      throw new BadRequestException('The selected variant is unavailable.');
    }

    const existing = await this.repository.findExistingItem(
      userId,
      productId,
      variant.id,
    );

    if (existing) {
      await this.repository.updateQuantity(
        existing.id,
        userId,
        existing.quantity + quantity,
      );
    } else {
      await this.repository.insertItem(
        userId,
        productId,
        variant.id,
        quantity,
      );
    }

    return this.getCart(userId);
  }

  async updateItemQuantity(
    userId: number,
    cartItemId: number,
    quantity: number,
  ): Promise<CartResponse> {
    if (quantity < 1) {
      throw new BadRequestException(
        'Quantity must be at least 1. Use DELETE to remove the item.',
      );
    }

    const updated = await this.repository.updateQuantity(
      cartItemId,
      userId,
      quantity,
    );

    if (!updated) {
      throw new NotFoundException('Cart item not found.');
    }

    return this.getCart(userId);
  }

  async removeItem(userId: number, cartItemId: number): Promise<CartResponse> {
    const removed = await this.repository.deleteItem(cartItemId, userId);

    if (!removed) {
      throw new NotFoundException('Cart item not found.');
    }

    return this.getCart(userId);
  }

  async clearCart(userId: number): Promise<{ success: true; message: string }> {
    await this.repository.clearForUser(userId);
    return { success: true, message: 'Cart cleared.' };
  }

  private toResponse(items: CartItemRow[]): CartResponse {
    const mapped = items.map(mapCartItem);
    return {
      items: mapped,
      itemCount: mapped.reduce((sum, item) => sum + item.quantity, 0),
    };
  }
}
