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
  CreateReviewData,
  UpdateReviewData,
} from './reviews.repository';
import { buildPaginatedResponse } from '@Common/query/query-response.util';
import { buildPaginationMeta } from '@Common/query/pagination.util';

export interface ReviewResponse {
  id: number;
  productId: number;
  userId: number | null;
  displayName: string;
  title: string | null;
  rating: number;
  comment: string;
  status: string;
  verifiedPurchase: boolean;
  helpfulCount: number;
  createdAt: Date | null;
  updatedAt: Date | null;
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

function mapReview(row: ReviewRow): ReviewResponse {
  return {
    id: row.id,
    productId: row.product_id,
    userId: row.user_id,
    displayName: row.display_name,
    title: row.title,
    rating: row.rating,
    comment: row.comment,
    status: row.status ?? 'pending',
    verifiedPurchase: row.verified_purchase ?? false,
    helpfulCount: row.helpful_count ?? 0,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapStats(stats: ProductReviewStats): ReviewStatsResponse {
  const total = stats.total_reviews || 1; // Prevent division by zero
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

  async getProductReviews(
    productId: number,
    options: {
      page?: number;
      limit?: number;
      sortBy?: 'newest' | 'oldest' | 'highest' | 'lowest' | 'helpful';
    } = {},
  ) {
    const { page = 1, limit = 10, sortBy = 'newest' } = options;
    const { items, total } = await this.repository.findByProduct(productId, {
      status: 'approved',
      page,
      limit,
      sortBy,
    });

    const mappedItems = items.map(mapReview);
    return buildPaginatedResponse(
      mappedItems,
      buildPaginationMeta(page, limit, total)
    );
  }

  async getProductStats(productId: number): Promise<ReviewStatsResponse> {
    const stats = await this.repository.getProductStats(productId);
    return mapStats(stats);
  }

  async getReviewById(id: number): Promise<ReviewResponse> {
    const review = await this.repository.findById(id);
    if (!review) {
      throw new NotFoundException('Review not found');
    }
    return mapReview(review);
  }

  async getUserReviewForProduct(userId: number, productId: number): Promise<ReviewResponse | null> {
    const review = await this.repository.findByUserAndProduct(userId, productId);
    return review ? mapReview(review) : null;
  }

  async createReview(
    userId: number | null,
    data: {
      productId: number;
      displayName: string;
      title?: string;
      rating: number;
      comment: string;
    },
  ): Promise<ReviewResponse> {
    // Validate rating
    if (data.rating < 1 || data.rating > 5) {
      throw new BadRequestException('Rating must be between 1 and 5');
    }

    // Check for duplicate review by authenticated user
    if (userId) {
      const existingReview = await this.repository.findByUserAndProduct(userId, data.productId);
      if (existingReview) {
        throw new ConflictException('You have already reviewed this product. Please edit your existing review.');
      }
    }

    // Check for verified purchase
    let verifiedPurchase = false;
    if (userId) {
      verifiedPurchase = await this.repository.checkVerifiedPurchase(userId, data.productId);
    }

    const createData: CreateReviewData = {
      product_id: data.productId,
      user_id: userId,
      display_name: data.displayName,
      title: data.title,
      rating: data.rating,
      comment: data.comment,
      verified_purchase: verifiedPurchase,
      status: 'pending', // All reviews start as pending
    };

    const review = await this.repository.create(createData);
    return mapReview(review);
  }

  async updateReview(
    reviewId: number,
    userId: number,
    data: {
      title?: string;
      rating?: number;
      comment?: string;
    },
  ): Promise<ReviewResponse> {
    const review = await this.repository.findById(reviewId);
    if (!review) {
      throw new NotFoundException('Review not found');
    }

    // Verify ownership
    if (review.user_id !== userId) {
      throw new ForbiddenException('You can only edit your own reviews');
    }

    // Validate rating if provided
    if (data.rating !== undefined && (data.rating < 1 || data.rating > 5)) {
      throw new BadRequestException('Rating must be between 1 and 5');
    }

    const updateData: UpdateReviewData = {};
    if (data.title !== undefined) updateData.title = data.title;
    if (data.rating !== undefined) updateData.rating = data.rating;
    if (data.comment !== undefined) updateData.comment = data.comment;

    // Reset status to pending when user edits
    updateData.status = 'pending';

    const updated = await this.repository.update(reviewId, updateData);
    return mapReview(updated);
  }

  async deleteReview(reviewId: number, userId: number): Promise<{ success: boolean; message: string }> {
    const review = await this.repository.findById(reviewId);
    if (!review) {
      throw new NotFoundException('Review not found');
    }

    // Verify ownership
    if (review.user_id !== userId) {
      throw new ForbiddenException('You can only delete your own reviews');
    }

    await this.repository.delete(reviewId);
    return { success: true, message: 'Review deleted successfully' };
  }

  async markHelpful(reviewId: number): Promise<{ success: boolean }> {
    const review = await this.repository.findById(reviewId);
    if (!review) {
      throw new NotFoundException('Review not found');
    }
    await this.repository.incrementHelpful(reviewId);
    return { success: true };
  }

  // Admin methods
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
      ...mapReview(item),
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

    return buildPaginatedResponse(
      mappedItems,
      buildPaginationMeta(page, limit, total)
    );
  }

  async adminUpdateStatus(reviewId: number, status: ReviewStatus): Promise<ReviewResponse> {
    const review = await this.repository.findById(reviewId);
    if (!review) {
      throw new NotFoundException('Review not found');
    }

    const updated = await this.repository.update(reviewId, { status });
    return mapReview(updated);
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
