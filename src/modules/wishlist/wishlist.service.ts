import { Injectable, NotFoundException } from '@nestjs/common';
import { WishlistRepository, WishlistItemWithProduct } from './wishlist.repository';
import { buildPaginatedResponse } from '@Common/query/query-response.util';
import { buildPaginationMeta } from '@Common/query/pagination.util';

export interface WishlistResponse {
  id: number;
  productId: number;
  variantId: number | null;
  createdAt: Date | null;
  product: {
    name: string;
    slug: string | null;
    image: string | null;
    brandName: string | null;
    categoryName: string | null;
  };
  variant: {
    sku: string | null;
    sellingPrice: number | null;
    tradePrice: number | null;
    stockQuantity: number | null;
  } | null;
  isActive: boolean;
}

function mapWishlistItem(item: WishlistItemWithProduct): WishlistResponse {
  return {
    id: item.id,
    productId: item.product_id,
    variantId: item.variant_id,
    createdAt: item.created_at,
    product: {
      name: item.product_name,
      slug: item.product_slug,
      image: item.product_image,
      brandName: item.brand_name,
      categoryName: item.category_name,
    },
    variant: item.variant_id
      ? {
          sku: item.variant_sku,
          sellingPrice: item.selling_price ? parseFloat(item.selling_price) : null,
          tradePrice: item.trade_price ? parseFloat(item.trade_price) : null,
          stockQuantity: item.stock_quantity,
        }
      : null,
    isActive: item.is_active ?? true,
  };
}

@Injectable()
export class WishlistService {
  constructor(private readonly repository: WishlistRepository) {}

  async getWishlist(userId: number, page = 1, limit = 20) {
    const { items, total } = await this.repository.findByUser(userId, page, limit);
    const mappedItems = items.map(mapWishlistItem);

    return buildPaginatedResponse(
      mappedItems,
      buildPaginationMeta(page, limit, total)
    );
  }

  async getWishlistProductIds(userId: number): Promise<number[]> {
    return this.repository.findProductIds(userId);
  }

  async isInWishlist(userId: number, productId: number, variantId?: number): Promise<boolean> {
    return this.repository.isInWishlist(userId, productId, variantId);
  }

  async addToWishlist(
    userId: number,
    productId: number,
    variantId?: number,
  ): Promise<{ id: number; message: string }> {
    const result = await this.repository.add(userId, productId, variantId);
    return {
      id: result.id,
      message: 'Added to wishlist',
    };
  }

  async removeFromWishlist(
    userId: number,
    productId: number,
    variantId?: number,
  ): Promise<{ success: boolean; message: string }> {
    const removed = await this.repository.remove(userId, productId, variantId);
    return {
      success: removed,
      message: removed ? 'Removed from wishlist' : 'Item not found in wishlist',
    };
  }

  async removeById(userId: number, wishlistId: number): Promise<{ success: boolean; message: string }> {
    const removed = await this.repository.removeById(userId, wishlistId);
    if (!removed) {
      throw new NotFoundException('Wishlist item not found');
    }
    return {
      success: true,
      message: 'Removed from wishlist',
    };
  }

  async toggleWishlist(
    userId: number,
    productId: number,
    variantId?: number,
  ): Promise<{ inWishlist: boolean; message: string }> {
    const result = await this.repository.toggle(userId, productId, variantId);
    return {
      inWishlist: result.inWishlist,
      message: result.inWishlist ? 'Added to wishlist' : 'Removed from wishlist',
    };
  }

  async getCount(userId: number): Promise<{ count: number }> {
    const count = await this.repository.count(userId);
    return { count };
  }

  async clearWishlist(userId: number): Promise<{ removed: number; message: string }> {
    const removed = await this.repository.clear(userId);
    return {
      removed,
      message: `Cleared ${removed} items from wishlist`,
    };
  }
}
