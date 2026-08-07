import { Test, TestingModule } from '@nestjs/testing';
import { ReviewsService } from './reviews.service';
import { ReviewsRepository } from './reviews.repository';
import {
  NotFoundException,
  BadRequestException,
  ConflictException,
  ForbiddenException,
} from '@nestjs/common';

describe('ReviewsService', () => {
  let service: ReviewsService;

  const mockRepository = {
    findByProduct: jest.fn(),
    getProductStats: jest.fn(),
    findById: jest.fn(),
    findApprovedById: jest.fn(),
    findByUserAndProduct: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
    delete: jest.fn(),
    findAllForAdmin: jest.fn(),
    bulkUpdateStatus: jest.fn(),
    bulkDelete: jest.fn(),
    hasCompletedPurchase: jest.fn(),
    isProductReviewable: jest.fn(),
    getUserFirstName: jest.fn(),
    truncateDisplayName: jest.fn(),
  };

  const baseReview = {
    id: 1,
    product_id: 1,
    user_id: 1,
    display_name: 'Jane',
    title: null,
    rating: 5,
    comment: 'Excellent quality',
    status: 'pending',
    verified_purchase: true,
    helpful_count: 0,
    created_at: new Date(),
    updated_at: new Date(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ReviewsService,
        { provide: ReviewsRepository, useValue: mockRepository },
      ],
    }).compile();

    service = module.get<ReviewsService>(ReviewsService);
    mockRepository.isProductReviewable.mockResolvedValue(true);
    mockRepository.truncateDisplayName.mockImplementation((name: string) => name || 'Customer');
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('getProductReviews', () => {
    it('returns approved reviews for a reviewable product', async () => {
      mockRepository.findByProduct.mockResolvedValue({
        items: [{ ...baseReview, status: 'approved' }],
        total: 1,
      });

      const result = await service.getProductReviews(1, { page: 1, limit: 10, rating: 5 });

      expect(result.data).toHaveLength(1);
      expect(result.data[0]).not.toHaveProperty('status');
      expect(mockRepository.findByProduct).toHaveBeenCalledWith(1, {
        status: 'approved',
        page: 1,
        limit: 10,
        sortBy: 'newest',
        rating: 5,
      });
    });

    it('throws when product is not reviewable', async () => {
      mockRepository.isProductReviewable.mockResolvedValue(false);

      await expect(service.getProductReviews(999)).rejects.toThrow(NotFoundException);
    });
  });

  describe('getPublicReviewById', () => {
    it('returns approved review without moderation fields', async () => {
      mockRepository.findApprovedById.mockResolvedValue({ ...baseReview, status: 'approved' });

      const result = await service.getPublicReviewById(1);

      expect(result.id).toBe(1);
      expect(result).not.toHaveProperty('status');
      expect(result).not.toHaveProperty('title');
    });

    it('throws when review is not approved', async () => {
      mockRepository.findApprovedById.mockResolvedValue(null);

      await expect(service.getPublicReviewById(1)).rejects.toThrow(NotFoundException);
    });
  });

  describe('createReview', () => {
    const createData = { productId: 1, rating: 5, comment: 'Great product' };

    it('creates review for verified buyer with derived display name', async () => {
      mockRepository.findByUserAndProduct.mockResolvedValue(null);
      mockRepository.hasCompletedPurchase.mockResolvedValue(true);
      mockRepository.getUserFirstName.mockResolvedValue('Jane');
      mockRepository.truncateDisplayName.mockReturnValue('Jane');
      mockRepository.create.mockResolvedValue(baseReview);

      const result = await service.createReview(1, createData);

      expect(result.status).toBe('pending');
      expect(result.verifiedPurchase).toBe(true);
      expect(mockRepository.create).toHaveBeenCalledWith({
        product_id: 1,
        user_id: 1,
        display_name: 'Jane',
        rating: 5,
        comment: 'Great product',
      });
    });

    it('rejects non-buyers', async () => {
      mockRepository.findByUserAndProduct.mockResolvedValue(null);
      mockRepository.hasCompletedPurchase.mockResolvedValue(false);

      await expect(service.createReview(1, createData)).rejects.toThrow(ForbiddenException);
    });

    it('rejects duplicate reviews', async () => {
      mockRepository.findByUserAndProduct.mockResolvedValue(baseReview);

      await expect(service.createReview(1, createData)).rejects.toThrow(ConflictException);
    });

    it('rejects invalid rating', async () => {
      await expect(
        service.createReview(1, { ...createData, rating: 6 }),
      ).rejects.toThrow(BadRequestException);
    });

    it('rejects when product is not reviewable', async () => {
      mockRepository.isProductReviewable.mockResolvedValue(false);

      await expect(service.createReview(1, createData)).rejects.toThrow(NotFoundException);
    });
  });

  describe('updateReview', () => {
    it('resets status to pending and is_approved via repository', async () => {
      mockRepository.findById.mockResolvedValue(baseReview);
      mockRepository.update.mockResolvedValue({ ...baseReview, status: 'pending', rating: 4 });

      const result = await service.updateReview(1, 1, { rating: 4 });

      expect(result.status).toBe('pending');
      expect(mockRepository.update).toHaveBeenCalledWith(1, {
        rating: 4,
        status: 'pending',
      });
    });

    it('throws when editing someone elses review', async () => {
      mockRepository.findById.mockResolvedValue({ ...baseReview, user_id: 2 });

      await expect(service.updateReview(1, 1, { rating: 4 })).rejects.toThrow(ForbiddenException);
    });
  });

  describe('getProductStats', () => {
    it('returns stats for reviewable product', async () => {
      mockRepository.getProductStats.mockResolvedValue({
        product_id: 1,
        average_rating: 4.5,
        total_reviews: 2,
        rating_1: 0,
        rating_2: 0,
        rating_3: 0,
        rating_4: 1,
        rating_5: 1,
      });

      const result = await service.getProductStats(1);

      expect(result.averageRating).toBe(4.5);
      expect(result.totalReviews).toBe(2);
    });
  });

  describe('getUserReviewContext', () => {
    it('returns existing review with canReview false', async () => {
      mockRepository.findByUserAndProduct.mockResolvedValue(baseReview);

      const result = await service.getUserReviewContext(1, 1);

      expect(result.review?.id).toBe(1);
      expect(result.canReview).toBe(false);
      expect(mockRepository.hasCompletedPurchase).not.toHaveBeenCalled();
    });

    it('returns canReview true when no review and verified purchase', async () => {
      mockRepository.findByUserAndProduct.mockResolvedValue(null);
      mockRepository.hasCompletedPurchase.mockResolvedValue(true);

      const result = await service.getUserReviewContext(1, 1);

      expect(result.review).toBeNull();
      expect(result.canReview).toBe(true);
    });

    it('returns canReview false when no review and no purchase', async () => {
      mockRepository.findByUserAndProduct.mockResolvedValue(null);
      mockRepository.hasCompletedPurchase.mockResolvedValue(false);

      const result = await service.getUserReviewContext(1, 1);

      expect(result.review).toBeNull();
      expect(result.canReview).toBe(false);
    });
  });

  describe('adminUpdateStatus', () => {
    it('syncs is_approved when approving', async () => {
      mockRepository.findById.mockResolvedValue(baseReview);
      mockRepository.update.mockResolvedValue({ ...baseReview, status: 'approved' });

      const result = await service.adminUpdateStatus(1, 'approved');

      expect(result.status).toBe('approved');
      expect(mockRepository.update).toHaveBeenCalledWith(1, { status: 'approved' });
    });
  });
});
