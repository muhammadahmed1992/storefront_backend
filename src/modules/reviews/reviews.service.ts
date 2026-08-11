import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ConflictException,
  ForbiddenException,
} from '@nestjs/common';
import {
  ReviewsRepository,
  ReviewRow,
  ProductReviewStats,
  ReviewStatus,
} from './reviews.repository';
import { buildPaginatedResponse } from '@Common/query/query-response.util';
import { buildPaginationMeta } from '@Common/query/pagination.util';

export interface PublicReviewResponse {
  id: number;
  productId: number;
  userId: number | null;
  displayName: string;
  rating: number;
  comment: string;
  verifiedPurchase: boolean;
  createdAt: Date | null;
  updatedAt: Date | null;
}

export interface AdminReviewResponse extends PublicReviewResponse {
  status: string;
}

export interface ReviewStatsResponse {
  productId: number;
  averageRating: number;
  totalReviews: number;
  ratingDistribution: {
    rating: number;
    count: number;
    percentage: number;
  }[];
}

export interface UserReviewContextResponse {
  review: AdminReviewResponse | null;
  canReview: boolean;
}

function mapPublicReview(row: ReviewRow): PublicReviewResponse {
  return {
    id: row.id,
    productId: row.product_id,
    userId: row.user_id,
    displayName: row.display_name,
    rating: row.rating,
    comment: row.comment,
    verifiedPurchase: row.verified_purchase ?? false,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapAdminReview(row: ReviewRow): AdminReviewResponse {
  return {
    ...mapPublicReview(row),
    status: row.status ?? 'pending',
  };
}

function mapStats(stats: ProductReviewStats): ReviewStatsResponse {
  const total = stats.total_reviews || 1;
  return {
    productId: stats.product_id,
    averageRating: stats.average_rating,
    totalReviews: stats.total_reviews,
    ratingDistribution: [
      { rating: 5, count: stats.rating_5, percentage: Math.round((stats.rating_5 / total) * 100) },
      { rating: 4, count: stats.rating_4, percentage: Math.round((stats.rating_4 / total) * 100) },
      { rating: 3, count: stats.rating_3, percentage: Math.round((stats.rating_3 / total) * 100) },
      { rating: 2, count: stats.rating_2, percentage: Math.round((stats.rating_2 / total) * 100) },
      { rating: 1, count: stats.rating_1, percentage: Math.round((stats.rating_1 / total) * 100) },
    ],
  };
}

@Injectable()
export class ReviewsService {
  constructor(private readonly repository: ReviewsRepository) {}

  private async ensureProductReviewable(productId: number): Promise<void> {
    const reviewable = await this.repository.isProductReviewable(productId);
    if (!reviewable) {
      throw new NotFoundException('Product not found');
    }
  }

  async getProductReviews(
    productId: number,
    options: {
      page?: number;
      limit?: number;
      sortBy?: 'newest' | 'oldest' | 'highest' | 'lowest';
      rating?: number;
    } = {},
  ) {
    await this.ensureProductReviewable(productId);

    const { page = 1, limit = 10, sortBy = 'newest', rating } = options;
    const { items, total } = await this.repository.findByProduct(productId, {
      status: 'approved',
      page,
      limit,
      sortBy,
      rating,
    });

    const mappedItems = items.map(mapPublicReview);
    return buildPaginatedResponse(mappedItems, buildPaginationMeta(page, limit, total));
  }

  async getStorefrontReviews(
    options: {
      page?: number;
      limit?: number;
      sortBy?: 'newest' | 'oldest' | 'highest' | 'lowest';
    } = {},
  ) {
    const { page = 1, limit = 12, sortBy = 'newest' } = options;
    const { items, total } = await this.repository.findApprovedForStorefront({
      page,
      limit,
      sortBy,
    });

    const mappedItems = items.map(mapPublicReview);
    return buildPaginatedResponse(mappedItems, buildPaginationMeta(page, limit, total));
  }

  async getProductStats(productId: number): Promise<ReviewStatsResponse> {
    await this.ensureProductReviewable(productId);
    const stats = await this.repository.getProductStats(productId);
    return mapStats(stats);
  }

  async getPublicReviewById(id: number): Promise<PublicReviewResponse> {
    const review = await this.repository.findApprovedById(id);
    if (!review) {
      throw new NotFoundException('Review not found');
    }
    return mapPublicReview(review);
  }

  async getUserReviewContext(
    userId: number,
    productId: number,
  ): Promise<UserReviewContextResponse> {
    await this.ensureProductReviewable(productId);
    const review = await this.repository.findByUserAndProduct(userId, productId);
    if (review) {
      return { review: mapAdminReview(review), canReview: false };
    }
    const canReview = await this.repository.hasCompletedPurchase(userId, productId);
    return { review: null, canReview };
  }

  async createReview(
    userId: number,
    data: {
      productId: number;
      rating: number;
      comment: string;
    },
  ): Promise<AdminReviewResponse> {
    if (data.rating < 1 || data.rating > 5) {
      throw new BadRequestException('Rating must be between 1 and 5');
    }

    await this.ensureProductReviewable(data.productId);

    const existingReview = await this.repository.findByUserAndProduct(userId, data.productId);
    if (existingReview) {
      throw new ConflictException(
        'You have already reviewed this product. Please edit your existing review.',
      );
    }

    const hasCompletedPurchase = await this.repository.hasCompletedPurchase(userId, data.productId);
    if (!hasCompletedPurchase) {
      throw new ForbiddenException(
        'You must purchase and receive this product before leaving a review.',
      );
    }

    const firstName = await this.repository.getUserFirstName(userId);
    const displayName = this.repository.truncateDisplayName(firstName);

    const review = await this.repository.create({
      product_id: data.productId,
      user_id: userId,
      display_name: displayName,
      rating: data.rating,
      comment: data.comment.trim(),
    });

    return mapAdminReview(review);
  }

  async updateReview(
    reviewId: number,
    userId: number,
    data: {
      rating?: number;
      comment?: string;
    },
  ): Promise<AdminReviewResponse> {
    const review = await this.repository.findById(reviewId);
    if (!review) {
      throw new NotFoundException('Review not found');
    }

    if (review.user_id !== userId) {
      throw new ForbiddenException('You can only edit your own reviews');
    }

    if (data.rating !== undefined && (data.rating < 1 || data.rating > 5)) {
      throw new BadRequestException('Rating must be between 1 and 5');
    }

    const updateData: { rating?: number; comment?: string; status: ReviewStatus } = {
      status: 'pending',
    };
    if (data.rating !== undefined) updateData.rating = data.rating;
    if (data.comment !== undefined) updateData.comment = data.comment.trim();

    const updated = await this.repository.update(reviewId, updateData);
    return mapAdminReview(updated);
  }

  async deleteReview(reviewId: number, userId: number): Promise<{ success: boolean; message: string }> {
    const review = await this.repository.findById(reviewId);
    if (!review) {
      throw new NotFoundException('Review not found');
    }

    if (review.user_id !== userId) {
      throw new ForbiddenException('You can only delete your own reviews');
    }

    await this.repository.delete(reviewId);
    return { success: true, message: 'Review deleted successfully' };
  }

  async getReviewsForAdmin(options: {
    status?: ReviewStatus | ReviewStatus[];
    productId?: number;
    search?: string;
    page?: number;
    limit?: number;
  } = {}) {
    const { page = 1, limit = 20 } = options;
    const { items, total } = await this.repository.findAllForAdmin(options);

    const mappedItems = items.map((item) => ({
      ...mapAdminReview(item),
      user: item.user_id
        ? {
            firstName: item.user_first_name,
            lastName: item.user_last_name,
          }
        : null,
      product: {
        name: item.product_name,
        slug: item.product_slug,
      },
    }));

    return buildPaginatedResponse(mappedItems, buildPaginationMeta(page, limit, total));
  }

  async adminUpdateStatus(reviewId: number, status: ReviewStatus): Promise<AdminReviewResponse> {
    const review = await this.repository.findById(reviewId);
    if (!review) {
      throw new NotFoundException('Review not found');
    }

    const updated = await this.repository.update(reviewId, { status });
    return mapAdminReview(updated);
  }

  async adminBulkUpdateStatus(
    ids: number[],
    status: ReviewStatus,
  ): Promise<{ updated: number; message: string }> {
    const updated = await this.repository.bulkUpdateStatus(ids, status);
    return {
      updated,
      message: `${updated} review(s) updated to ${status}`,
    };
  }

  async adminDeleteReview(reviewId: number): Promise<{ success: boolean; message: string }> {
    const review = await this.repository.findById(reviewId);
    if (!review) {
      throw new NotFoundException('Review not found');
    }
    await this.repository.delete(reviewId);
    return { success: true, message: 'Review deleted successfully' };
  }

  async adminBulkDelete(ids: number[]): Promise<{ deleted: number; message: string }> {
    const deleted = await this.repository.bulkDelete(ids);
    return {
      deleted,
      message: `${deleted} review(s) deleted`,
    };
  }
}
