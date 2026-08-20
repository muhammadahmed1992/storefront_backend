import { Test, TestingModule } from '@nestjs/testing';
import { CartService } from './cart.service';
import { CartRepository } from './cart.repository';
import {
  BadRequestException,
  NotFoundException,
} from '@nestjs/common';

describe('CartService', () => {
  let service: CartService;

  const mockRepository = {
    findByUser: jest.fn(),
    findExistingItem: jest.fn(),
    insertItem: jest.fn(),
    updateQuantity: jest.fn(),
    deleteItem: jest.fn(),
    clearForUser: jest.fn(),
    isProductAvailable: jest.fn(),
    resolveVariant: jest.fn(),
  };

  const baseRow = {
    id: 1,
    product_id: 10,
    variant_id: 20,
    quantity: 2,
    product_name: 'Test Product',
    product_slug: 'test-product',
    brand_slug: 'brand',
    variant_sku: 'SKU-1',
    product_image: '/img.jpg',
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CartService,
        { provide: CartRepository, useValue: mockRepository },
      ],
    }).compile();

    service = module.get<CartService>(CartService);
    mockRepository.isProductAvailable.mockResolvedValue(true);
    mockRepository.resolveVariant.mockResolvedValue({
      id: 20,
      sku: 'SKU-1',
      is_active: true,
    });
    mockRepository.findByUser.mockResolvedValue([baseRow]);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('addItem', () => {
    it('creates a new cart item when none exists', async () => {
      mockRepository.findExistingItem.mockResolvedValue(null);
      mockRepository.insertItem.mockResolvedValue(1);

      const result = await service.addItem(5, 10, 2, 20);

      expect(mockRepository.insertItem).toHaveBeenCalledWith(5, 10, 20, 2);
      expect(result.items).toHaveLength(1);
      expect(result.itemCount).toBe(2);
    });

    it('merges quantity when the same product and variant already exist', async () => {
      mockRepository.findExistingItem.mockResolvedValue({ id: 1, quantity: 2 });
      mockRepository.findByUser.mockResolvedValue([
        { ...baseRow, quantity: 3 },
      ]);

      const result = await service.addItem(5, 10, 1, 20);

      expect(mockRepository.updateQuantity).toHaveBeenCalledWith(1, 5, 3);
      expect(result.items[0].quantity).toBe(3);
    });

    it('rejects variants that do not belong to the product', async () => {
      mockRepository.resolveVariant.mockResolvedValue(null);

      await expect(service.addItem(5, 10, 1, 99)).rejects.toThrow(
        BadRequestException,
      );
    });

    it('requires variant selection for multi-variant products', async () => {
      mockRepository.resolveVariant.mockResolvedValue(null);

      await expect(service.addItem(5, 10, 1)).rejects.toThrow(
        BadRequestException,
      );
    });
  });

  describe('updateItemQuantity', () => {
    it('updates quantity for owned cart item', async () => {
      mockRepository.updateQuantity.mockResolvedValue(true);
      mockRepository.findByUser.mockResolvedValue([
        { ...baseRow, quantity: 4 },
      ]);

      const result = await service.updateItemQuantity(5, 1, 4);

      expect(result.items[0].quantity).toBe(4);
    });

    it('rejects invalid quantity', async () => {
      await expect(service.updateItemQuantity(5, 1, 0)).rejects.toThrow(
        BadRequestException,
      );
    });

    it('throws when cart item is not owned by user', async () => {
      mockRepository.updateQuantity.mockResolvedValue(false);

      await expect(service.updateItemQuantity(5, 999, 2)).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('removeItem', () => {
    it('removes an owned cart item', async () => {
      mockRepository.deleteItem.mockResolvedValue(true);
      mockRepository.findByUser.mockResolvedValue([]);

      const result = await service.removeItem(5, 1);

      expect(result.items).toHaveLength(0);
    });

    it('throws when cart item is missing', async () => {
      mockRepository.deleteItem.mockResolvedValue(false);

      await expect(service.removeItem(5, 999)).rejects.toThrow(
        NotFoundException,
      );
    });
  });
});
