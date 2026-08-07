import { Test, TestingModule } from '@nestjs/testing';
import { WishlistService } from './wishlist.service';
import { WishlistRepository } from './wishlist.repository';
import {
  NotFoundException,
  ConflictException,
  BadRequestException,
} from '@nestjs/common';

describe('WishlistService', () => {
  let service: WishlistService;

  const mockRepository = {
    findByUser: jest.fn(),
    findProductIds: jest.fn(),
    isInWishlist: jest.fn(),
    isProductWishlistable: jest.fn(),
    add: jest.fn(),
    remove: jest.fn(),
    toggle: jest.fn(),
    count: jest.fn(),
  };

  const baseItem = {
    id: 1,
    product_id: 10,
    variant_id: null,
    created_at: new Date(),
    product_name: 'Test Product',
    product_slug: 'test-product',
    product_image: '/img.jpg',
    brand_name: 'Brand',
    category_name: 'Category',
    category_slug: 'category',
    variant_sku: null,
    selling_price: '99.00',
    compare_price: '120.00',
    discount_percent: 10,
    stock_quantity: 5,
    average_rating: 4.5,
    is_active: true,
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        WishlistService,
        { provide: WishlistRepository, useValue: mockRepository },
      ],
    }).compile();

    service = module.get<WishlistService>(WishlistService);
    mockRepository.isProductWishlistable.mockResolvedValue(true);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('getWishlist', () => {
    it('returns paginated wishlist items', async () => {
      mockRepository.findByUser.mockResolvedValue({ items: [baseItem], total: 1 });

      const result = await service.getWishlist(1, 1, 20);

      expect(result.data).toHaveLength(1);
      expect(result.data[0].productId).toBe(10);
      expect(result.data[0].pricing.price).toBe(99);
      expect(result.pagination.total).toBe(1);
    });
  });

  describe('addToWishlist', () => {
    it('adds a wishlistable product', async () => {
      mockRepository.add.mockResolvedValue({ id: 5, created: true });

      const result = await service.addToWishlist(1, 10);

      expect(result.id).toBe(5);
      expect(mockRepository.add).toHaveBeenCalledWith(1, 10, undefined);
    });

    it('throws ConflictException when duplicate', async () => {
      mockRepository.add.mockResolvedValue({ id: 5, created: false });

      await expect(service.addToWishlist(1, 10)).rejects.toThrow(ConflictException);
    });

    it('throws when product is not wishlistable', async () => {
      mockRepository.isProductWishlistable.mockResolvedValue(false);

      await expect(service.addToWishlist(1, 10)).rejects.toThrow(BadRequestException);
    });
  });

  describe('removeFromWishlist', () => {
    it('removes an existing item', async () => {
      mockRepository.remove.mockResolvedValue(true);

      const result = await service.removeFromWishlist(1, 10);

      expect(result.success).toBe(true);
    });

    it('throws NotFoundException when item missing', async () => {
      mockRepository.remove.mockResolvedValue(false);

      await expect(service.removeFromWishlist(1, 10)).rejects.toThrow(NotFoundException);
    });
  });

  describe('toggleWishlist', () => {
    it('removes when already in wishlist', async () => {
      mockRepository.isInWishlist.mockResolvedValue(true);
      mockRepository.remove.mockResolvedValue(true);

      const result = await service.toggleWishlist(1, 10);

      expect(result.inWishlist).toBe(false);
    });

    it('adds when not in wishlist', async () => {
      mockRepository.isInWishlist.mockResolvedValue(false);
      mockRepository.add.mockResolvedValue({ id: 5, created: true });

      const result = await service.toggleWishlist(1, 10);

      expect(result.inWishlist).toBe(true);
    });

    it('rejects inactive products when adding via toggle', async () => {
      mockRepository.isInWishlist.mockResolvedValue(false);
      mockRepository.isProductWishlistable.mockResolvedValue(false);

      await expect(service.toggleWishlist(1, 10)).rejects.toThrow(BadRequestException);
    });
  });

  describe('getCount', () => {
    it('returns active wishlist count', async () => {
      mockRepository.count.mockResolvedValue(3);

      const result = await service.getCount(1);

      expect(result.count).toBe(3);
    });
  });

  describe('isInWishlist', () => {
    it('delegates to repository', async () => {
      mockRepository.isInWishlist.mockResolvedValue(true);

      const result = await service.isInWishlist(1, 10);

      expect(result).toBe(true);
    });
  });
});
