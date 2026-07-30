import { readFileSync } from 'fs';
import { join } from 'path';
import { ReviewsController } from './reviews.controller';
import { ReviewsService } from './reviews.service';

describe('ReviewsController', () => {
  let controller: ReviewsController;

  const mockService = {
    getProductReviews: jest.fn(),
    getProductStats: jest.fn(),
    getPublicReviewById: jest.fn(),
    getUserReviewForProduct: jest.fn(),
    createReview: jest.fn(),
    updateReview: jest.fn(),
    deleteReview: jest.fn(),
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
    controller = new ReviewsController(mockService as unknown as ReviewsService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('route ordering', () => {
    it('declares static admin and product routes before parameterized :id routes', () => {
      const source = readFileSync(join(__dirname, 'reviews.controller.ts'), 'utf8');

      const adminListIndex = source.indexOf("@Get('admin/list')");
      const userProductIndex = source.indexOf("@Get('user/product/:productId')");
      const productStatsIndex = source.indexOf("@Get('product/:productId/stats')");
      const productListIndex = source.indexOf("@Get('product/:productId')");
      const idRouteIndex = source.indexOf("@Get(':id')");

      expect(adminListIndex).toBeGreaterThan(-1);
      expect(userProductIndex).toBeGreaterThan(-1);
      expect(productStatsIndex).toBeGreaterThan(-1);
      expect(productListIndex).toBeGreaterThan(-1);
      expect(idRouteIndex).toBeGreaterThan(-1);

      expect(adminListIndex).toBeLessThan(idRouteIndex);
      expect(userProductIndex).toBeLessThan(idRouteIndex);
      expect(productStatsIndex).toBeLessThan(idRouteIndex);
      expect(productListIndex).toBeLessThan(idRouteIndex);
      expect(productStatsIndex).toBeLessThan(productListIndex);
    });

    it('does not expose helpful endpoint', () => {
      const source = readFileSync(join(__dirname, 'reviews.controller.ts'), 'utf8');
      expect(source).not.toContain('markHelpful');
      expect(source).not.toContain('helpful');
    });
  });

  describe('getProductReviews', () => {
    it('delegates to service with query params', async () => {
      const mockResult = { data: [], pagination: { page: 1, limit: 10, total: 0, totalPages: 0, hasNext: false, hasPrevious: false } };
      mockService.getProductReviews.mockResolvedValue(mockResult);

      const result = await controller.getProductReviews(1, { rating: 5 }, mockTenant);

      expect(result).toEqual(mockResult);
      expect(mockService.getProductReviews).toHaveBeenCalledWith(1, { rating: 5 });
    });
  });

  describe('createReview', () => {
    it('creates review for authenticated user', async () => {
      const dto = { productId: 1, rating: 5, comment: 'Great product' };
      const mockReview = {
        id: 1,
        productId: 1,
        userId: 1,
        displayName: 'Jane',
        rating: 5,
        comment: 'Great product',
        status: 'pending',
        verifiedPurchase: true,
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      mockService.createReview.mockResolvedValue(mockReview);

      const result = await controller.createReview({ user: mockUser }, dto, mockTenant);

      expect(result).toEqual(mockReview);
      expect(mockService.createReview).toHaveBeenCalledWith(1, dto);
    });
  });

  describe('getReview', () => {
    it('returns public approved review only', async () => {
      const mockReview = {
        id: 1,
        productId: 1,
        userId: 1,
        displayName: 'Jane',
        rating: 5,
        comment: 'Great',
        verifiedPurchase: true,
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      mockService.getPublicReviewById.mockResolvedValue(mockReview);

      const result = await controller.getReview(1, mockTenant);

      expect(result).toEqual(mockReview);
      expect(mockService.getPublicReviewById).toHaveBeenCalledWith(1);
    });
  });

  describe('Admin Operations', () => {
    it('delegates admin list', async () => {
      const mockResult = { data: [], pagination: { page: 1, limit: 20, total: 0, totalPages: 0, hasNext: false, hasPrevious: false } };
      mockService.getReviewsForAdmin.mockResolvedValue(mockResult);

      const result = await controller.getAdminReviews({}, mockTenant);

      expect(result).toEqual(mockResult);
    });

    it('delegates bulk status update', async () => {
      const dto = { ids: [1, 2], status: 'approved' as const };
      mockService.adminBulkUpdateStatus.mockResolvedValue({ updated: 2, message: '2 review(s) updated to approved' });

      const result = await controller.adminBulkUpdateStatus(dto, mockTenant);

      expect(result.updated).toBe(2);
    });
  });
});
