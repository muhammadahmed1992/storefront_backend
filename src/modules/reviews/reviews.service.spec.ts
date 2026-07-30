import { Test, TestingModule } from '@nestjs/testing';
import { ReviewsService } from './reviews.service';
import { ReviewsRepository } from './reviews.repository';
import { NotFoundException, BadRequestException, ConflictException, ForbiddenException } from '@nestjs/common';

describe('ReviewsService', () => {
  let service: ReviewsService;

  const mockRepository = {
    findByProduct: jest.fn(),
    getProductStats: jest.fn(),
    findById: jest.fn(),
    findByUserAndProduct: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
    delete: jest.fn(),
    incrementHelpful: jest.fn(),
    findAllForAdmin: jest.fn(),
    bulkUpdateStatus: jest.fn(),
    bulkDelete: jest.fn(),
    checkVerifiedPurchase: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ReviewsService,
        {
          provide: ReviewsRepository,
          useValue: mockRepository,
        },
      ],
    }).compile();

    service = module.get<ReviewsService>(ReviewsService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('getProductReviews', () => {
    it('should return paginated reviews for a product', async () => {
      const mockReviews = [
        {
          id: 1,
          product_id: 1,
          user_id: null,
          display_name: 'John Doe',
          title: 'Great product',
          rating: 5,
          comment: 'Excellent quality',
          status: 'approved',
          verified_purchase: false,
          helpful_count: 0,
          created_at: new Date(),
          updated_at: new Date(),
        },
      ];

      mockRepository.findByProduct.mockResolvedValue({
        items: mockReviews,
        total: 1,
      });

      const result = await service.getProductReviews(1, { page: 1, limit: 10 });

      expect(result.data).toHaveLength(1);
      expect(result.pagination.total).toBe(1);
      expect(mockRepository.findByProduct).toHaveBeenCalledWith(1, {
        status: 'approved',
        page: 1,
        limit: 10,
        sortBy: 'newest',
      });
    });

    it('should return empty array when no reviews exist', async () => {
      mockRepository.findByProduct.mockResolvedValue({
        items: [],
        total: 0,
      });

      const result = await service.getProductReviews(1);

      expect(result.data).toHaveLength(0);
      expect(result.pagination.total).toBe(0);
    });
  });

  describe('getProductStats', () => {
    it('should return statistics for a product', async () => {
      const mockStats = {
        product_id: 1,
        average_rating: 4.5,
        total_reviews: 10,
        rating_1: 0,
        rating_2: 1,
        rating_3: 2,
        rating_4: 3,
        rating_5: 4,
      };

      mockRepository.getProductStats.mockResolvedValue(mockStats);

      const result = await service.getProductStats(1);

      expect(result.productId).toBe(1);
      expect(result.averageRating).toBe(4.5);
      expect(result.totalReviews).toBe(10);
      expect(result.ratingDistribution).toHaveLength(5);
      expect(result.ratingDistribution[0].rating).toBe(5);
      expect(result.ratingDistribution[0].count).toBe(4);
    });
  });

  describe('getReviewById', () => {
    it('should return a review by id', async () => {
      const mockReview = {
        id: 1,
        product_id: 1,
        user_id: null,
        display_name: 'John Doe',
        title: 'Great product',
        rating: 5,
        comment: 'Excellent quality',
        status: 'approved',
        verified_purchase: false,
        helpful_count: 0,
        created_at: new Date(),
        updated_at: new Date(),
      };

      mockRepository.findById.mockResolvedValue(mockReview);

      const result = await service.getReviewById(1);

      expect(result.id).toBe(1);
      expect(result.rating).toBe(5);
    });

    it('should throw NotFoundException when review does not exist', async () => {
      mockRepository.findById.mockResolvedValue(null);

      await expect(service.getReviewById(999)).rejects.toThrow(NotFoundException);
    });
  });

  describe('createReview', () => {
    it('should create a review with valid data', async () => {
      const reviewData = {
        productId: 1,
        displayName: 'John Doe',
        title: 'Great product',
        rating: 5,
        comment: 'Excellent quality and fast shipping',
      };

      mockRepository.findByUserAndProduct.mockResolvedValue(null);
      mockRepository.checkVerifiedPurchase.mockResolvedValue(false);
      mockRepository.create.mockResolvedValue({
        id: 1,
        product_id: 1,
        user_id: null,
        display_name: 'John Doe',
        title: 'Great product',
        rating: 5,
        comment: 'Excellent quality and fast shipping',
        status: 'pending',
        verified_purchase: false,
        helpful_count: 0,
        created_at: new Date(),
        updated_at: new Date(),
      });

      const result = await service.createReview(null, reviewData);

      expect(result.rating).toBe(5);
      expect(result.status).toBe('pending');
      expect(mockRepository.create).toHaveBeenCalled();
    });

    it('should throw BadRequestException for invalid rating', async () => {
      const reviewData = {
        productId: 1,
        displayName: 'John Doe',
        rating: 6,
        comment: 'Invalid rating test',
      };

      await expect(service.createReview(null, reviewData)).rejects.toThrow(BadRequestException);
    });

    it('should throw ConflictException when user already reviewed product', async () => {
      const reviewData = {
        productId: 1,
        displayName: 'John Doe',
        rating: 5,
        comment: 'Duplicate review test',
      };

      mockRepository.findByUserAndProduct.mockResolvedValue({
        id: 1,
        product_id: 1,
        user_id: 1,
      });

      await expect(service.createReview(1, reviewData)).rejects.toThrow(ConflictException);
    });

    it('should mark review as verified purchase when user has purchased', async () => {
      const reviewData = {
        productId: 1,
        displayName: 'John Doe',
        rating: 5,
        comment: 'Verified purchase test',
      };

      mockRepository.findByUserAndProduct.mockResolvedValue(null);
      mockRepository.checkVerifiedPurchase.mockResolvedValue(true);
      mockRepository.create.mockResolvedValue({
        id: 1,
        product_id: 1,
        user_id: 1,
        display_name: 'John Doe',
        title: null,
        rating: 5,
        comment: 'Verified purchase test',
        status: 'pending',
        verified_purchase: true,
        helpful_count: 0,
        created_at: new Date(),
        updated_at: new Date(),
      });

      const result = await service.createReview(1, reviewData);

      expect(result.verifiedPurchase).toBe(true);
      expect(mockRepository.checkVerifiedPurchase).toHaveBeenCalledWith(1, 1);
    });
  });

  describe('updateReview', () => {
    it('should update own review', async () => {
      const existingReview = {
        id: 1,
        product_id: 1,
        user_id: 1,
        display_name: 'John Doe',
        title: 'Great product',
        rating: 5,
        comment: 'Original comment',
        status: 'approved',
        verified_purchase: false,
        helpful_count: 0,
        created_at: new Date(),
        updated_at: new Date(),
      };

      mockRepository.findById.mockResolvedValue(existingReview);
      mockRepository.update.mockResolvedValue({
        ...existingReview,
        rating: 4,
        comment: 'Updated comment',
        status: 'pending',
      });

      const result = await service.updateReview(1, 1, {
        rating: 4,
        comment: 'Updated comment',
      });

      expect(result.rating).toBe(4);
      expect(result.status).toBe('pending');
      expect(mockRepository.update).toHaveBeenCalledWith(1, expect.objectContaining({
        rating: 4,
        comment: 'Updated comment',
        status: 'pending',
      }));
    });

    it('should throw ForbiddenException when updating someone elses review', async () => {
      const existingReview = {
        id: 1,
        product_id: 1,
        user_id: 2,
        display_name: 'Other User',
      };

      mockRepository.findById.mockResolvedValue(existingReview);

      await expect(service.updateReview(1, 1, { rating: 4 })).rejects.toThrow(ForbiddenException);
    });

    it('should throw NotFoundException when review does not exist', async () => {
      mockRepository.findById.mockResolvedValue(null);

      await expect(service.updateReview(999, 1, { rating: 4 })).rejects.toThrow(NotFoundException);
    });
  });

  describe('deleteReview', () => {
    it('should delete own review', async () => {
      const existingReview = {
        id: 1,
        user_id: 1,
      };

      mockRepository.findById.mockResolvedValue(existingReview);
      mockRepository.delete.mockResolvedValue(true);

      const result = await service.deleteReview(1, 1);

      expect(result.success).toBe(true);
      expect(mockRepository.delete).toHaveBeenCalledWith(1);
    });

    it('should throw ForbiddenException when deleting someone elses review', async () => {
      const existingReview = {
        id: 1,
        user_id: 2,
      };

      mockRepository.findById.mockResolvedValue(existingReview);

      await expect(service.deleteReview(1, 1)).rejects.toThrow(ForbiddenException);
    });
  });

  describe('markHelpful', () => {
    it('should increment helpful count', async () => {
      const existingReview = {
        id: 1,
        helpful_count: 5,
      };

      mockRepository.findById.mockResolvedValue(existingReview);
      mockRepository.incrementHelpful.mockResolvedValue(undefined);

      const result = await service.markHelpful(1);

      expect(result.success).toBe(true);
      expect(mockRepository.incrementHelpful).toHaveBeenCalledWith(1);
    });

    it('should throw NotFoundException when review does not exist', async () => {
      mockRepository.findById.mockResolvedValue(null);

      await expect(service.markHelpful(999)).rejects.toThrow(NotFoundException);
    });
  });

  describe('Admin Operations', () => {
    describe('adminUpdateStatus', () => {
      it('should update review status', async () => {
        const existingReview = {
          id: 1,
          status: 'pending',
        };

        mockRepository.findById.mockResolvedValue(existingReview);
        mockRepository.update.mockResolvedValue({
          ...existingReview,
          status: 'approved',
        });

        const result = await service.adminUpdateStatus(1, 'approved');

        expect(result.status).toBe('approved');
      });

      it('should throw NotFoundException when review does not exist', async () => {
        mockRepository.findById.mockResolvedValue(null);

        await expect(service.adminUpdateStatus(999, 'approved')).rejects.toThrow(NotFoundException);
      });
    });

    describe('adminBulkUpdateStatus', () => {
      it('should update multiple reviews status', async () => {
        mockRepository.bulkUpdateStatus.mockResolvedValue(3);

        const result = await service.adminBulkUpdateStatus([1, 2, 3], 'approved');

        expect(result.updated).toBe(3);
        expect(result.message).toContain('3 review(s)');
      });
    });

    describe('adminBulkDelete', () => {
      it('should delete multiple reviews', async () => {
        mockRepository.bulkDelete.mockResolvedValue(2);

        const result = await service.adminBulkDelete([1, 2]);

        expect(result.deleted).toBe(2);
        expect(result.message).toContain('2 review(s)');
      });
    });
  });
});
