import { ReviewsController } from './reviews.controller';
import { ReviewsService } from './reviews.service';

describe('ReviewsController', () => {
  let controller: ReviewsController;
  let service: ReviewsService;

  const mockService = {
    getProductReviews: jest.fn(),
    getProductStats: jest.fn(),
    getReviewById: jest.fn(),
    getUserReviewForProduct: jest.fn(),
    createReview: jest.fn(),
    updateReview: jest.fn(),
    deleteReview: jest.fn(),
    markHelpful: jest.fn(),
    getReviewsForAdmin: jest.fn(),
    adminUpdateStatus: jest.fn(),
    adminBulkUpdateStatus: jest.fn(),
    adminDeleteReview: jest.fn(),
    adminBulkDelete: jest.fn(),
  };

  const mockTenant = {
    id: 1,
    name: 'Test Tenant',
    domain_identifier: 'localhost',
    storage_key: 'test-storage',
  };
  const mockUser = { id: 1, email: 'user@test.com' };

  beforeEach(() => {
    service = mockService as any;
    controller = new ReviewsController(service);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('getProductReviews', () => {
    it('should return reviews for a product', async () => {
      const mockResult = {
        data: [],
        pagination: {
          page: 1,
          limit: 10,
          total: 0,
          totalPages: 0,
          hasNext: false,
          hasPrevious: false,
        },
      };

      mockService.getProductReviews.mockResolvedValue(mockResult);

      const result = await controller.getProductReviews(1, {}, mockTenant);

      expect(result).toEqual(mockResult);
      expect(mockService.getProductReviews).toHaveBeenCalledWith(1, {});
    });
  });

  describe('getProductStats', () => {
    it('should return statistics for a product', async () => {
      const mockStats = {
        productId: 1,
        averageRating: 4.5,
        totalReviews: 10,
        ratingDistribution: [],
      };

      mockService.getProductStats.mockResolvedValue(mockStats);

      const result = await controller.getProductStats(1, mockTenant);

      expect(result).toEqual(mockStats);
      expect(mockService.getProductStats).toHaveBeenCalledWith(1);
    });
  });

  describe('getReview', () => {
    it('should return a single review', async () => {
      const mockReview = {
        id: 1,
        productId: 1,
        rating: 5,
        comment: 'Great',
      };

      mockService.getReviewById.mockResolvedValue(mockReview);

      const result = await controller.getReview(1, mockTenant);

      expect(result).toEqual(mockReview);
    });
  });

  describe('createReview', () => {
    it('should create a review for authenticated user', async () => {
      const dto = {
        productId: 1,
        displayName: 'Test User',
        rating: 5,
        comment: 'Great product',
      };

      const mockReview = {
        id: 1,
        ...dto,
        userId: 1,
        title: null,
        status: 'pending',
        verifiedPurchase: false,
        helpfulCount: 0,
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      mockService.createReview.mockResolvedValue(mockReview);

      const req = { user: mockUser };
      const result = await controller.createReview(req, dto, mockTenant);

      expect(result).toEqual(mockReview);
      expect(mockService.createReview).toHaveBeenCalledWith(1, dto);
    });

    it('should create a review for anonymous user', async () => {
      const dto = {
        productId: 1,
        displayName: 'Anonymous',
        rating: 5,
        comment: 'Great product',
      };

      const mockReview = {
        id: 1,
        ...dto,
        userId: null,
        title: null,
        status: 'pending',
        verifiedPurchase: false,
        helpfulCount: 0,
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      mockService.createReview.mockResolvedValue(mockReview);

      const req = {};
      const result = await controller.createReview(req, dto, mockTenant);

      expect(result).toEqual(mockReview);
      expect(mockService.createReview).toHaveBeenCalledWith(null, dto);
    });
  });

  describe('updateReview', () => {
    it('should update own review', async () => {
      const dto = {
        rating: 4,
        comment: 'Updated comment',
      };

      const mockReview = {
        id: 1,
        ...dto,
        status: 'pending',
      };

      mockService.updateReview.mockResolvedValue(mockReview);

      const req = { user: mockUser };
      const result = await controller.updateReview(req, 1, dto, mockTenant);

      expect(result).toEqual(mockReview);
      expect(mockService.updateReview).toHaveBeenCalledWith(1, 1, dto);
    });
  });

  describe('deleteReview', () => {
    it('should delete own review', async () => {
      const mockResult = {
        success: true,
        message: 'Review deleted successfully',
      };

      mockService.deleteReview.mockResolvedValue(mockResult);

      const req = { user: mockUser };
      const result = await controller.deleteReview(req, 1, mockTenant);

      expect(result).toEqual(mockResult);
      expect(mockService.deleteReview).toHaveBeenCalledWith(1, 1);
    });
  });

  describe('markHelpful', () => {
    it('should mark review as helpful', async () => {
      const mockResult = { success: true };

      mockService.markHelpful.mockResolvedValue(mockResult);

      const result = await controller.markHelpful(1, mockTenant);

      expect(result).toEqual(mockResult);
      expect(mockService.markHelpful).toHaveBeenCalledWith(1);
    });
  });

  describe('Admin Operations', () => {
    describe('getAdminReviews', () => {
      it('should return all reviews for admin', async () => {
        const mockResult = {
          data: [],
          pagination: {
            page: 1,
            limit: 20,
            total: 0,
            totalPages: 0,
            hasNext: false,
            hasPrevious: false,
          },
        };

        mockService.getReviewsForAdmin.mockResolvedValue(mockResult);

        const result = await controller.getAdminReviews({}, mockTenant);

        expect(result).toEqual(mockResult);
      });
    });

    describe('adminUpdateStatus', () => {
      it('should update review status', async () => {
        const dto = { status: 'approved' as const };
        const mockReview = {
          id: 1,
          status: 'approved',
        };

        mockService.adminUpdateStatus.mockResolvedValue(mockReview);

        const result = await controller.adminUpdateStatus(1, dto, mockTenant);

        expect(result).toEqual(mockReview);
        expect(mockService.adminUpdateStatus).toHaveBeenCalledWith(1, 'approved');
      });
    });

    describe('adminBulkUpdateStatus', () => {
      it('should bulk update review status', async () => {
        const dto = {
          ids: [1, 2, 3],
          status: 'approved' as const,
        };

        const mockResult = {
          updated: 3,
          message: '3 review(s) updated to approved',
        };

        mockService.adminBulkUpdateStatus.mockResolvedValue(mockResult);

        const result = await controller.adminBulkUpdateStatus(dto, mockTenant);

        expect(result).toEqual(mockResult);
      });
    });

    describe('adminDeleteReview', () => {
      it('should delete review as admin', async () => {
        const mockResult = {
          success: true,
          message: 'Review deleted successfully',
        };

        mockService.adminDeleteReview.mockResolvedValue(mockResult);

        const result = await controller.adminDeleteReview(1, mockTenant);

        expect(result).toEqual(mockResult);
      });
    });

    describe('adminBulkDelete', () => {
      it('should bulk delete reviews', async () => {
        const dto = { ids: [1, 2] };
        const mockResult = {
          deleted: 2,
          message: '2 review(s) deleted',
        };

        mockService.adminBulkDelete.mockResolvedValue(mockResult);

        const result = await controller.adminBulkDelete(dto, mockTenant);

        expect(result).toEqual(mockResult);
      });
    });
  });
});
