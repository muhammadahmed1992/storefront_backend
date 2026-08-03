import {
  Injectable,
  NotFoundException,
  ConflictException,
  BadRequestException,
} from '@nestjs/common';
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
    categorySlug: string | null;
  };
  pricing: {
    price: number | null;
    comparePrice: number | null;
    discountPercent: number | null;
  };
  stockQuantity: number | null;
  averageRating: number;
  isPurchasable: boolean;
}

function mapWishlistItem(item: WishlistItemWithProduct): WishlistResponse {
  const price = item.selling_price ? parseFloat(item.selling_price) : null;
  const comparePrice = item.compare_price ? parseFloat(item.compare_price) : null;
  const stock = item.stock_quantity ?? 0;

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
      categorySlug: item.category_slug,
    },
    pricing: {
      price,
      comparePrice,
      discountPercent: item.discount_percent,
    },
    stockQuantity: item.stock_quantity,
    averageRating: Number(item.average_rating ?? 0),
    isPurchasable: (item.is_active ?? false) && stock > 0,
  };
}

@Injectable()
export class WishlistService {
  constructor(private readonly repository: WishlistRepository) {}

  private async ensureProductWishlistable(productId: number): Promise<void> {
    const wishlistable = await this.repository.isProductWishlistable(productId);
    if (!wishlistable) {
      throw new BadRequestException('This product cannot be added to your wishlist.');
    }
  }

  async getWishlist(userId: number, page = 1, limit = 20) {
    const { items, total } = await this.repository.findByUser(userId, page, limit);
    const mappedItems = items.map(mapWishlistItem);

    return buildPaginatedResponse(
      mappedItems,
      buildPaginationMeta(page, limit, total),
    );
  }

  async getWishlistProductIds(userId: number): Promise<number[]> {
    return this.repository.findProductIds(userId);
  }

  async isInWishlist(userId: number, productId: number): Promise<boolean> {
    return this.repository.isInWishlist(userId, productId);
  }

  async addToWishlist(
    userId: number,
    productId: number,
    variantId?: number,
  ): Promise<{ id: number; message: string }> {
    await this.ensureProductWishlistable(productId);

    const result = await this.repository.add(userId, productId, variantId);
    if (!result.created) {
      throw new ConflictException('Product is already in your wishlist.');
    }

    return {
      id: result.id,
      message: 'Added to wishlist',
    };
  }

  async removeFromWishlist(
    userId: number,
    productId: number,
  ): Promise<{ success: boolean; message: string }> {
    const removed = await this.repository.remove(userId, productId);
    if (!removed) {
      throw new NotFoundException('Item not found in wishlist');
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
    const exists = await this.repository.isInWishlist(userId, productId);
    if (exists) {
      await this.repository.remove(userId, productId);
      return { inWishlist: false, message: 'Removed from wishlist' };
    }

    await this.ensureProductWishlistable(productId);
    await this.repository.add(userId, productId, variantId);
    return { inWishlist: true, message: 'Added to wishlist' };
  }

  async getCount(userId: number): Promise<{ count: number }> {
    const count = await this.repository.count(userId);
    return { count };
  }
}
