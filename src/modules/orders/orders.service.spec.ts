import { Test, TestingModule } from '@nestjs/testing';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
} from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { OrdersService } from './orders.service';
import { OrdersRepository } from './orders.repository';
import { PromotionsService } from '../promotions/promotions.service';
import { CampaignsService } from '../campaigns/campaigns.service';
import { DATABASE_CONNECTION } from '@DataAccess/database.constants';
import { RolesLookupService } from '@Common/services/roles-lookup.service';
import { tenantLocalStorage } from '@DataAccess/tenant-context/tenant-context';
import { ORDER_STATUS_IDS } from '@Common/utils/order-lifecycle';
import { CreateOrderDto } from './dto/create-order.dto';

const TENANT_ID = 1;
const CUSTOMER_ROLE_ID = 3;
const USER_ID = 42;

const tenantContext = {
  id: TENANT_ID,
  domainIdentifier: 'localhost',
  storageKey: 'localhost',
  currencyCode: 'PKR',
  enabledFeatureSlugs: ['discounts', 'promotions'],
};

const baseDto: CreateOrderDto = {
  phone: '03001234567',
  address: '123 Main Street',
  city: 'Lahore',
  country: 'PK',
  paymentMethod: 'cod',
  items: [{ productId: 10, variantId: 20, quantity: 2 }],
  expectedTotal: 1800,
};

const lineItems = [
  {
    productId: 10,
    variantId: 20,
    categoryId: 1,
    brandId: 2,
    quantity: 2,
    unitPrice: 900,
    referencePrice: 1000,
    productName: 'Test Product',
    sku: 'SKU-1',
  },
];

const pricing = {
  subtotal: 1800,
  campaignDiscount: 0,
  promoDiscount: 0,
  shipping: 0,
  total: 1800,
  appliedPromoCode: null,
  appliedCampaignTitle: null,
  appliedCampaignCode: null,
  discountSource: 'none' as const,
  lineItems: lineItems.map(
    ({ productId, variantId, quantity, unitPrice, referencePrice, productName, sku }) => ({
      productId,
      variantId,
      quantity,
      unitPrice,
      referencePrice,
      productName,
      sku,
    }),
  ),
};

function runWithTenant<T>(fn: () => Promise<T>) {
  return tenantLocalStorage.run(tenantContext, fn);
}

function buildTrxMock() {
  return {
    insertInto: jest.fn((table: string) => {
      if (table === 'addresses') {
        return {
          values: jest.fn().mockReturnValue({
            returning: jest.fn().mockReturnValue({
              executeTakeFirstOrThrow: jest.fn().mockResolvedValue({ id: 100 }),
            }),
          }),
        };
      }

      if (table === 'orders') {
        return {
          values: jest.fn().mockReturnValue({
            returningAll: jest.fn().mockReturnValue({
              executeTakeFirstOrThrow: jest.fn().mockResolvedValue({
                id: 501,
                order_number: 'ORD-TEST-001',
                tenant_id: TENANT_ID,
                user_id: USER_ID,
                total_amount: '1800',
                status_id: ORDER_STATUS_IDS.PENDING,
              }),
            }),
          }),
        };
      }

      return {
        values: jest.fn().mockReturnValue({
          execute: jest.fn().mockResolvedValue(undefined),
        }),
      };
    }),
    updateTable: jest.fn().mockReturnValue({
      set: jest.fn().mockReturnValue({
        where: jest.fn().mockReturnValue({
          where: jest.fn().mockReturnValue({
            execute: jest.fn().mockResolvedValue(undefined),
          }),
          execute: jest.fn().mockResolvedValue(undefined),
        }),
      }),
    }),
  };
}

describe('OrdersService.create', () => {
  let service: OrdersService;
  let transactionExecute: jest.Mock;
  let mockDb: { transaction: jest.Mock };

  beforeEach(async () => {
    transactionExecute = jest.fn();

    mockDb = {
      transaction: jest.fn(() => ({ execute: transactionExecute })),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        OrdersService,
        { provide: DATABASE_CONNECTION, useValue: mockDb },
        {
          provide: RolesLookupService,
          useValue: {
            requireIdByName: jest.fn().mockReturnValue(CUSTOMER_ROLE_ID),
          },
        },
        { provide: PromotionsService, useValue: {} },
        { provide: CampaignsService, useValue: {} },
        { provide: OrdersRepository, useValue: {} },
        { provide: EventEmitter2, useValue: { emit: jest.fn() } },
      ],
    }).compile();

    service = module.get(OrdersService);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('creates an order with server-side pricing, stock deduction, and tenant-scoped writes', async () => {
    const mockTrx = buildTrxMock();
    transactionExecute.mockImplementation(async (callback) => callback(mockTrx));

    const resolveLineItems = jest
      .spyOn(service as any, 'resolveLineItems')
      .mockResolvedValue(lineItems);
    const computeCheckoutPricing = jest
      .spyOn(service as any, 'computeCheckoutPricing')
      .mockResolvedValue(pricing);
    const deductVariantStock = jest
      .spyOn(service as any, 'deductVariantStock')
      .mockResolvedValue(undefined);
    jest.spyOn(service as any, 'resolveAuthenticatedCustomer').mockResolvedValue({
      id: USER_ID,
      email: 'customer@test.com',
      phone: '03001234567',
      role_id: CUSTOMER_ROLE_ID,
    });

    const createdOrder = {
      id: 501,
      orderNumber: 'ORD-TEST-001',
      totalAmount: 1800,
      currencyCode: 'PKR',
      status: 'pending',
      email: 'customer@test.com',
      customerName: 'Jane',
      items: [],
    };
    const findById = jest.spyOn(service, 'findById').mockResolvedValue(createdOrder as any);

    const result = await runWithTenant(() => service.create(baseDto, USER_ID));

    expect(resolveLineItems).toHaveBeenCalledWith(
      mockTrx,
      baseDto.items,
      expect.objectContaining({ lock: true, validateStock: true }),
    );
    expect(computeCheckoutPricing).toHaveBeenCalledWith(
      lineItems,
      undefined,
      mockTrx,
    );
    expect(deductVariantStock).toHaveBeenCalledWith(
      mockTrx,
      20,
      2,
      'Test Product',
    );
    expect(mockTrx.insertInto).toHaveBeenCalledWith('orders');
    expect(findById).toHaveBeenCalledWith(501);
    expect(result).toEqual(createdOrder);
  });

  it('rejects unsupported payment methods before starting a transaction', async () => {
    await expect(
      runWithTenant(() =>
        service.create({ ...baseDto, paymentMethod: 'card' as 'cod' }, USER_ID),
      ),
    ).rejects.toThrow(BadRequestException);

    expect(mockDb.transaction).not.toHaveBeenCalled();
  });

  it('rejects orders when stock is insufficient inside the transaction', async () => {
    transactionExecute.mockImplementation(async (callback) => callback(buildTrxMock()));
    const findById = jest.spyOn(service, 'findById');

    jest.spyOn(service as any, 'resolveLineItems').mockRejectedValue(
      new BadRequestException(
        'Insufficient stock for Test Product. Available: 1, requested: 2.',
      ),
    );

    await expect(runWithTenant(() => service.create(baseDto, USER_ID))).rejects.toThrow(
      BadRequestException,
    );

    expect(findById).not.toHaveBeenCalled();
  });

  it('rejects orders when expectedTotal does not match server pricing', async () => {
    transactionExecute.mockImplementation(async (callback) => callback(buildTrxMock()));
    const findById = jest.spyOn(service, 'findById');

    jest.spyOn(service as any, 'resolveLineItems').mockResolvedValue(lineItems);
    jest.spyOn(service as any, 'computeCheckoutPricing').mockResolvedValue(pricing);

    await expect(
      runWithTenant(() =>
        service.create({ ...baseDto, expectedTotal: 1700 }, USER_ID),
      ),
    ).rejects.toThrow(ConflictException);

    expect(findById).not.toHaveBeenCalled();
  });

  it('rejects unavailable products before order persistence', async () => {
    transactionExecute.mockImplementation(async (callback) => callback(buildTrxMock()));

    jest.spyOn(service as any, 'resolveLineItems').mockRejectedValue(
      new BadRequestException('Product 10 is unavailable.'),
    );

    await expect(runWithTenant(() => service.create(baseDto, USER_ID))).rejects.toThrow(
      BadRequestException,
    );
  });

  it('rejects non-customer users from placing orders', async () => {
    transactionExecute.mockImplementation(async (callback) => callback(buildTrxMock()));
    const findById = jest.spyOn(service, 'findById');

    jest.spyOn(service as any, 'resolveLineItems').mockResolvedValue(lineItems);
    jest.spyOn(service as any, 'computeCheckoutPricing').mockResolvedValue(pricing);
    jest.spyOn(service as any, 'deductVariantStock').mockResolvedValue(undefined);
    jest.spyOn(service as any, 'resolveAuthenticatedCustomer').mockRejectedValue(
      new ForbiddenException('Only registered customers can place orders'),
    );

    await expect(runWithTenant(() => service.create(baseDto, USER_ID))).rejects.toThrow(
      ForbiddenException,
    );

    expect(findById).not.toHaveBeenCalled();
  });

  it('propagates transaction failures without returning a successful order', async () => {
    transactionExecute.mockRejectedValue(new Error('transaction aborted'));
    const findById = jest.spyOn(service, 'findById');

    jest.spyOn(service as any, 'resolveLineItems').mockResolvedValue(lineItems);

    await expect(runWithTenant(() => service.create(baseDto, USER_ID))).rejects.toThrow(
      'transaction aborted',
    );

    expect(findById).not.toHaveBeenCalled();
  });
});
