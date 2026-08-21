import {
  Injectable,
  Inject,
  BadRequestException,
  NotFoundException,
  ConflictException,
  ForbiddenException,
  Logger,
} from '@nestjs/common';
import { Kysely, Transaction, sql } from 'kysely';
import { DATABASE_CONNECTION } from '@DataAccess/database.constants';
import { DB } from '@DataAccess/database.types';
import { BaseRepository } from '@DataAccess/base.repository';
import { CreateOrderDto } from './dto/create-order.dto';
import { PreviewCheckoutDto } from './dto/create-order.dto';
import { RolesLookupService } from '@Common/services/roles-lookup.service';
import { ROLE_CUSTOMER } from '@Common/constants/roles.constants';
import { computeFinalPrice, roundMoney } from '../products/utils/pricing.util';
import { PromotionsService } from '../promotions/promotions.service';
import { CampaignsService } from '../campaigns/campaigns.service';
import { buildPaginatedResponse } from '@Common/query/query-response.util';
import { OrderListQueryDto } from './dto/order-list-query.dto';
import { ParsedQuery } from '@Common/query/parsed-query.types';
import { resolveOrderListQuery } from './query/order-list-query.resolver';
import { OrdersRepository } from './orders.repository';
import {
  assertValidOrderTransition,
  ORDER_STATUS_IDS,
  ORDER_STATUS_LABELS,
  shouldRestoreInventoryOnCancel,
} from '@Common/utils/order-lifecycle';
import {
  extractPromoCodeFromOrderNotes,
  promoUsageDeltaOnTransition,
} from '@Common/utils/order-revenue.util';
import { logTransactionFailure } from '@Common/utils/lifecycle-log.util';
import { runDbOperation } from '@Common/utils/database-error.util';
import {
  normalizeCurrencyCode,
  resolveCurrencyId,
} from '@Common/constants/currency.constants';
import { tenantLocalStorage } from '@DataAccess/tenant-context/tenant-context';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { NOTIFICATION_EVENTS } from '@Modules/notifications/events/event-names';
import { OrderCreatedEvent, OrderStatusChangedEvent } from '@Modules/notifications/events/order.events';

type DbOrTrx = Kysely<DB> | Transaction<DB>;

interface ResolvedLineItem {
  productId: number;
  variantId: number;
  categoryId: number | null;
  brandId: number | null;
  quantity: number;
  unitPrice: number;
  referencePrice: number;
  productName: string;
  sku: string;
}

export interface CheckoutPricingResult {
  subtotal: number;
  campaignDiscount: number;
  promoDiscount: number;
  shipping: number;
  total: number;
  appliedPromoCode: string | null;
  appliedCampaignTitle: string | null;
  appliedCampaignCode: string | null;
  discountSource: 'promo' | 'campaign' | 'none';
  lineItems: Array<{
    productId: number;
    variantId: number;
    quantity: number;
    unitPrice: number;
    referencePrice: number;
    productName: string;
    sku: string;
  }>;
}

@Injectable()
export class OrdersService extends BaseRepository {
  private readonly logger = new Logger(OrdersService.name);

  constructor(
    @Inject(DATABASE_CONNECTION) db: Kysely<DB>,
    private readonly rolesLookup: RolesLookupService,
    private readonly promotionsService: PromotionsService,
    private readonly campaignsService: CampaignsService,
    private readonly repository: OrdersRepository,
    private readonly eventEmitter: EventEmitter2,
  ) {
    super(db);
  }

  async previewCheckout(dto: PreviewCheckoutDto): Promise<CheckoutPricingResult> {
    const normalizedItems = this.normalizeOrderItems(dto.items);
    const lineItems = await this.resolveLineItems(this.db, normalizedItems, {
      lock: false,
      validateStock: false,
    });
    return this.computeCheckoutPricing(lineItems, dto.promoCode);
  }

  async create(dto: CreateOrderDto, userId: number) {
    if (dto.paymentMethod !== 'cod') {
      throw new BadRequestException('Only cash on delivery is supported.');
    }

    const normalizedItems = this.normalizeOrderItems(dto.items);
    const orderNumber = this.generateOrderNumber();

    const order = await runDbOperation(
      () =>
        this.db.transaction().execute(async (trx) => {
          const lineItems = await this.resolveLineItems(trx, normalizedItems, {
            lock: true,
            validateStock: true,
          });
          const pricing = await this.computeCheckoutPricing(
            lineItems,
            dto.promoCode,
            trx,
          );

          if (dto.expectedTotal != null) {
            const expected = roundMoney(Number(dto.expectedTotal));
            const actual = roundMoney(pricing.total);
            if (expected !== actual) {
              throw new ConflictException(
                'Order has changed, please review your cart and try again.',
              );
            }
          }

          const {
            total: totalAmount,
            appliedPromoCode,
            appliedCampaignTitle,
            appliedCampaignCode,
            discountSource,
            campaignDiscount,
            promoDiscount,
          } = pricing;
          const discountAmount =
            discountSource === 'promo' ? promoDiscount : campaignDiscount;

          for (const item of lineItems) {
            await this.deductVariantStock(trx, item.variantId, item.quantity, item.productName);
          }

          const user = await this.resolveAuthenticatedCustomer(trx, userId);
          const deliveryPhone = dto.phone.trim();

          if (deliveryPhone && deliveryPhone !== (user.phone || '').trim()) {
            await trx
              .updateTable('users')
              .set({ phone: deliveryPhone, updated_at: new Date() })
              .where('id', '=', user.id)
              .where('tenant_id', '=', this.tenantId)
              .execute();
          }

          const address = await trx
            .insertInto('addresses')
            .values({
              tenant_id: this.tenantId,
              user_id: user.id,
              street: dto.address.trim(),
              city: dto.city?.trim() || null,
              country: dto.country?.trim() || 'PK',
              postal_code: dto.postalCode?.trim() || null,
              state: null,
              is_default: true,
            })
            .returning(['id'])
            .executeTakeFirstOrThrow();

          const notesParts = [
            dto.notes?.trim(),
            dto.deliveryType && dto.deliveryType !== 'standard'
              ? `Delivery: ${dto.deliveryType.trim()}`
              : null,
          ].filter(Boolean);

          const tenantCurrencyCode = normalizeCurrencyCode(
            tenantLocalStorage.getStore()?.currencyCode,
          );

          const inserted = await trx
            .insertInto('orders')
            .values({
              tenant_id: this.tenantId,
              order_number: orderNumber,
              user_id: user.id,
              total_amount: String(totalAmount),
              status_id: ORDER_STATUS_IDS.PENDING,
              delivery_address_id: address.id,
              billing_address_id: address.id,
              delivery_phone: deliveryPhone || null,
              applied_promo_code: appliedPromoCode || null,
              applied_campaign_title: appliedCampaignTitle || null,
              applied_campaign_code: appliedCampaignCode || null,
              discount_source: discountSource,
              discount_amount: String(discountAmount || 0),
              currency_id: resolveCurrencyId(tenantCurrencyCode),
              currency_code: tenantCurrencyCode,
              notes: notesParts.join('\n') || null,
            })
            .returningAll()
            .executeTakeFirstOrThrow();

          for (const item of lineItems) {
            await trx
              .insertInto('order_items')
              .values({
                order_id: inserted.id,
                product_id: item.productId,
                variant_id: item.variantId,
                quantity: item.quantity,
                unit_price: String(item.unitPrice),
                unit_price_snapshot: String(item.referencePrice),
                product_name: item.productName,
                sku: item.sku,
                tax: '0',
              })
              .execute();
          }

          return inserted;
        }),
      { entity: 'order' },
    ).catch((error) => {
      logTransactionFailure(this.logger, 'order', 'create', error);
      throw error;
    });

    this.logger.log(`Order ${order.order_number} created for tenant ${this.tenantId}`);
    const createdOrder = await this.findById(order.id);
    this.emitOrderCreated(createdOrder);
    return createdOrder;
  }

  async findAll(query: OrderListQueryDto, _pipeParsed?: ParsedQuery) {
    const context = resolveOrderListQuery(query);
    const { rows, pagination } = await this.repository.search(context);
    const data = rows.map((row) => this.mapOrderRow(row));
    return buildPaginatedResponse(data, pagination);
  }

  /** Derived financial metrics — completed orders only, never persisted. */
  async getFinancialStats() {
    const [summary, revenueByMonth] = await Promise.all([
      this.repository.getFinancialSummary(),
      this.repository.getRevenueByMonth(6),
    ]);

    return {
      grossRevenue: summary.grossRevenue,
      completedOrderCount: summary.completedOrderCount,
      revenueByMonth,
      revenueStatus: ORDER_STATUS_LABELS.DELIVERED,
    };
  }

  async findById(id: number) {
    const row = await this.db
      .selectFrom('orders as o')
      .innerJoin('users as u', 'u.id', 'o.user_id')
      .leftJoin('order_status as os', 'os.id', 'o.status_id')
      .leftJoin('addresses as da', 'da.id', 'o.delivery_address_id')
      .select([
        'o.id',
        'o.order_number',
        'o.total_amount',
        'o.status_id',
        'o.notes',
        'o.delivery_phone',
        'o.applied_promo_code',
        'o.applied_campaign_title',
        'o.applied_campaign_code',
        'o.discount_source',
        'o.discount_amount',
        'o.currency_code',
        'o.created_at',
        'o.updated_at',
        'u.first_name',
        'u.phone',
        'u.email',
        'os.status as status_label',
        'da.street as address_street',
        'da.city as address_city',
        'da.state as address_state',
        'da.country as address_country',
        'da.postal_code as address_postal_code',
      ])
      .where('o.id', '=', id)
      .where('o.tenant_id', '=', this.tenantId)
      .executeTakeFirst();

    if (!row) {
      throw new NotFoundException(`Order with ID ${id} not found`);
    }

    const items = await this.db
      .selectFrom('order_items')
      .selectAll()
      .where('order_id', '=', id)
      .execute();

    return {
      ...this.mapOrderRow(row),
      items: items.map((item) => ({
        id: item.id,
        productId: item.product_id,
        variantId: item.variant_id,
        quantity: item.quantity,
        unitPrice: Number(item.unit_price),
        productName: item.product_name,
        sku: item.sku,
      })),
    };
  }

  async findByOrderNumberForUser(orderNumber: string, userId: number) {
    const row = await this.db
      .selectFrom('orders')
      .select(['id'])
      .where('tenant_id', '=', this.tenantId)
      .where('user_id', '=', userId)
      .where('order_number', '=', orderNumber)
      .executeTakeFirst();

    if (!row) {
      throw new NotFoundException(`Order ${orderNumber} not found`);
    }

    return this.findById(row.id);
  }

  async findAllForUser(userId: number, page = 1, pageSize = 20) {
    const safePage = Math.max(1, page);
    const safePageSize = Math.min(Math.max(1, pageSize), 50);
    const { rows, pagination } = await this.repository.searchForUser(
      userId,
      safePage,
      safePageSize,
    );

    const data = rows.map((row) => ({
      id: row.id,
      orderNumber: row.order_number,
      order_number: row.order_number,
      totalAmount: Number(row.total_amount),
      total_amount: Number(row.total_amount),
      currencyCode: row.currency_code,
      currency_code: row.currency_code,
      status: row.status_label,
      createdAt: row.created_at,
      created_at: row.created_at,
      itemCount: Number(row.item_count ?? 0),
      item_count: Number(row.item_count ?? 0),
    }));

    return buildPaginatedResponse(data, pagination);
  }

  async updateStatus(id: number, statusId: number) {
    let statusTransition: {
      previousStatus: string | null;
      nextStatus: string;
    } | null = null;

    await runDbOperation(
      () =>
        this.db.transaction().execute(async (trx) => {
          const order = await trx
            .selectFrom('orders')
            .select(['id', 'status_id', 'notes', 'applied_promo_code'])
            .where('id', '=', id)
            .where('tenant_id', '=', this.tenantId)
            .forUpdate()
            .executeTakeFirst();

          if (!order) {
            throw new NotFoundException(`Order with ID ${id} not found`);
          }

          if (order.status_id === statusId) {
            return;
          }

          const currentStatus = await trx
            .selectFrom('order_status')
            .select(['id', 'status'])
            .where('id', '=', order.status_id)
            .executeTakeFirst();

          const nextStatus = await trx
            .selectFrom('order_status')
            .select(['id', 'status'])
            .where('id', '=', statusId)
            .executeTakeFirst();

          if (!nextStatus) {
            throw new BadRequestException(`Invalid status ID ${statusId}`);
          }

          assertValidOrderTransition(currentStatus?.status, nextStatus.status);

          if (shouldRestoreInventoryOnCancel(currentStatus?.status, nextStatus.status)) {
            await this.lockOrderVariantRows(trx, id);
            await this.restoreOrderStock(trx, id);
          }

          const promoDelta = promoUsageDeltaOnTransition(
            currentStatus?.status,
            nextStatus.status,
          );
          if (promoDelta !== 0) {
            const promoCode =
              order.applied_promo_code ?? extractPromoCodeFromOrderNotes(order.notes);
            if (promoCode) {
              await this.adjustPromoUsedCount(trx, promoCode, promoDelta);
            }
          }

          const patch: Record<string, unknown> = {
            status_id: statusId,
            updated_at: new Date(),
          };
          const label = String(nextStatus.status || '').toLowerCase();
          if (label === ORDER_STATUS_LABELS.PROCESSING) {
            patch.confirmed_at = new Date();
          }
          if (label === ORDER_STATUS_LABELS.SHIPPED) {
            patch.shipped_at = new Date();
          }
          if (label === ORDER_STATUS_LABELS.DELIVERED) {
            patch.delivered_at = new Date();
          }

          await trx
            .updateTable('orders')
            .set(patch)
            .where('id', '=', id)
            .where('tenant_id', '=', this.tenantId)
            .execute();

          statusTransition = {
            previousStatus: currentStatus?.status ?? null,
            nextStatus: String(nextStatus.status),
          };
        }),
      { entity: 'order' },
    ).catch((error) => {
      logTransactionFailure(this.logger, 'order', 'updateStatus', error);
      throw error;
    });

    const updatedOrder = await this.findById(id);
    if (statusTransition) {
      this.emitOrderStatusChanged(updatedOrder, statusTransition);
    }
    return updatedOrder;
  }

  private async adjustPromoUsedCount(
    trx: Transaction<DB>,
    promoCode: string,
    delta: number,
  ) {
    if (!promoCode || delta === 0) return;

    const promoRow = await trx
      .selectFrom('promo_codes')
      .select(['used_count'])
      .where('tenant_id', '=', this.tenantId)
      .where('code', '=', promoCode)
      .executeTakeFirst();

    if (!promoRow) return;

    const nextCount = Math.max(0, Number(promoRow.used_count ?? 0) + delta);
    await trx
      .updateTable('promo_codes')
      .set({ used_count: nextCount })
      .where('tenant_id', '=', this.tenantId)
      .where('code', '=', promoCode)
      .execute();
  }

  private mapOrderRow(row: any) {
    const currencyCode = normalizeCurrencyCode(row.currency_code);
    const street = row.address_street ?? row.street ?? null;
    const city = row.address_city ?? row.city ?? null;
    const state = row.address_state ?? row.state ?? null;
    const country = row.address_country ?? row.country ?? null;
    const postalCode = row.address_postal_code ?? row.postal_code ?? null;
    const shippingAddress = [street, city, state, postalCode, country].filter(Boolean).join(', ') || null;

    return {
      id: row.id,
      orderNumber: row.order_number,
      order_number: row.order_number,
      totalAmount: Number(row.total_amount),
      total_amount: Number(row.total_amount),
      currencyCode,
      currency_code: currencyCode,
      statusId: row.status_id,
      status_id: row.status_id,
      status: row.status_label,
      customerName: row.first_name,
      customer_name: row.first_name,
      phone: row.phone,
      deliveryPhone: row.delivery_phone,
      delivery_phone: row.delivery_phone,
      appliedPromoCode: row.applied_promo_code,
      applied_promo_code: row.applied_promo_code,
      appliedCampaignTitle: row.applied_campaign_title,
      applied_campaign_title: row.applied_campaign_title,
      appliedCampaignCode: row.applied_campaign_code,
      applied_campaign_code: row.applied_campaign_code,
      discountSource: row.discount_source,
      discount_source: row.discount_source,
      discountAmount: row.discount_amount != null ? Number(row.discount_amount) : 0,
      discount_amount: row.discount_amount != null ? Number(row.discount_amount) : 0,
      email: row.email,
      notes: row.notes,
      address: street,
      street,
      city,
      state,
      country,
      postalCode,
      postal_code: postalCode,
      shippingAddress,
      shipping_address: shippingAddress,
      createdAt: row.created_at,
      created_at: row.created_at,
      updatedAt: row.updated_at,
      updated_at: row.updated_at,
    };
  }

  private generateOrderNumber() {
    const stamp = Date.now().toString(36).toUpperCase();
    const rand = Math.random().toString(36).slice(2, 6).toUpperCase();
    return `ORD-${stamp}-${rand}`;
  }

  private normalizeOrderItems(items: CreateOrderDto['items']) {
    const map = new Map<string, { productId: number; variantId?: number; quantity: number }>();

    for (const item of items) {
      const key = `${item.productId}:${item.variantId ?? 'auto'}`;
      const existing = map.get(key);
      if (existing) {
        existing.quantity += item.quantity;
      } else {
        map.set(key, {
          productId: item.productId,
          variantId: item.variantId,
          quantity: item.quantity,
        });
      }
    }

    return Array.from(map.values());
  }

  private async computeCheckoutPricing(
    lineItems: ResolvedLineItem[],
    promoCode?: string | null,
    db: DbOrTrx = this.db,
  ): Promise<CheckoutPricingResult> {
    const subtotal = roundMoney(
      lineItems.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0),
    );

    const campaignDiscount = await this.campaignsService.computeBestCheckoutDiscount(
      lineItems.map((item) => ({
        productId: item.productId,
        variantId: item.variantId,
        categoryId: item.categoryId,
        brandId: item.brandId,
        quantity: item.quantity,
        unitPrice: item.unitPrice,
      })),
      subtotal,
      db,
    );

    let promoResult: Awaited<ReturnType<PromotionsService['validateForCheckout']>> | null = null;
    if (promoCode) {
      if (!this.hasFeature('promotions')) {
        throw new BadRequestException(
          'Feature "promotions" is not enabled for this store. Contact support to enable it.',
        );
      }
      promoResult = await this.promotionsService.validateForCheckout(promoCode, subtotal);
    }

    const campaignTotal = roundMoney(Math.max(0, subtotal - campaignDiscount.discountAmount));
    const promoTotal = promoResult?.totalAfterDiscount ?? subtotal;

    let total = subtotal;
    let appliedPromoCode: string | null = null;
    let appliedCampaignTitle: string | null = null;
    let appliedCampaignCode: string | null = null;
    let promoDiscount = 0;
    let campaignDiscountAmount = 0;
    let discountSource: CheckoutPricingResult['discountSource'] = 'none';

    if (promoResult && promoTotal <= campaignTotal) {
      total = promoTotal;
      promoDiscount = promoResult.discountAmount;
      appliedPromoCode = promoResult.code;
      discountSource = 'promo';
    } else if (campaignDiscount.discountAmount > 0) {
      total = campaignTotal;
      campaignDiscountAmount = campaignDiscount.discountAmount;
      appliedCampaignTitle = campaignDiscount.campaignTitle;
      appliedCampaignCode = campaignDiscount.campaignCode;
      discountSource = 'campaign';
    } else if (promoResult) {
      total = promoTotal;
      promoDiscount = promoResult.discountAmount;
      appliedPromoCode = promoResult.code;
      discountSource = 'promo';
    }

    return {
      subtotal,
      campaignDiscount: campaignDiscountAmount,
      promoDiscount,
      shipping: 0,
      total,
      appliedPromoCode,
      appliedCampaignTitle,
      appliedCampaignCode,
      discountSource,
      lineItems: lineItems.map((item) => ({
        productId: item.productId,
        variantId: item.variantId,
        quantity: item.quantity,
        unitPrice: item.unitPrice,
        referencePrice: item.referencePrice,
        productName: item.productName,
        sku: item.sku,
      })),
    };
  }

  private async resolveLineItems(
    db: DbOrTrx,
    items: Array<{ productId: number; variantId?: number; quantity: number }>,
    options: { lock: boolean; validateStock: boolean },
  ): Promise<ResolvedLineItem[]> {
    const sortedItems = [...items].sort((a, b) => {
      const left = a.variantId ?? a.productId;
      const right = b.variantId ?? b.productId;
      return left - right;
    });

    const resolved: ResolvedLineItem[] = [];

    for (const item of sortedItems) {
      if (item.quantity <= 0) {
        throw new BadRequestException('Order item quantity must be greater than zero.');
      }

      const productQuery = db
        .selectFrom('products')
        .select(['id', 'name', 'is_active', 'deleted_at', 'category_id', 'brand_id'])
        .where('id', '=', item.productId)
        .where('tenant_id', '=', this.tenantId);

      const product = options.lock
        ? await productQuery.forUpdate().executeTakeFirst()
        : await productQuery.executeTakeFirst();

      if (!product || product.deleted_at || !product.is_active) {
        throw new BadRequestException(`Product ${item.productId} is unavailable.`);
      }

      let variant;
      if (item.variantId) {
        const variantQuery = db
          .selectFrom('product_variants')
          .select([
            'id',
            'sku',
            'selling_price',
            'discount_percent',
            'stock_quantity',
            'is_active',
          ])
          .where('id', '=', item.variantId)
          .where('product_id', '=', item.productId)
          .where('tenant_id', '=', this.tenantId);

        variant = options.lock
          ? await variantQuery.forUpdate().executeTakeFirst()
          : await variantQuery.executeTakeFirst();
      } else {
        const variantsQuery = db
          .selectFrom('product_variants')
          .select([
            'id',
            'sku',
            'selling_price',
            'discount_percent',
            'stock_quantity',
            'is_active',
          ])
          .where('product_id', '=', item.productId)
          .where('tenant_id', '=', this.tenantId)
          .where('is_active', '=', true);

        const variants = options.lock
          ? await variantsQuery.forUpdate().execute()
          : await variantsQuery.execute();

        if (variants.length === 0) {
          throw new BadRequestException(`Variant for product ${item.productId} is unavailable.`);
        }
        if (variants.length > 1) {
          throw new BadRequestException('Variant selection required.');
        }
        variant = variants[0];
      }

      if (!variant || !variant.is_active) {
        throw new BadRequestException(`Variant for product ${item.productId} is unavailable.`);
      }

      const stock = Number(variant.stock_quantity ?? 0);
      if (options.validateStock && stock < item.quantity) {
        throw new BadRequestException(
          `Insufficient stock for ${product.name}. Available: ${stock}, requested: ${item.quantity}.`,
        );
      }

      const referencePrice = Number(variant.selling_price);
      const discountsEnabled = this.hasFeature('discounts');
      const unitPrice = computeFinalPrice(
        referencePrice,
        variant.discount_percent != null ? Number(variant.discount_percent) : null,
        { discountsEnabled },
      );

      resolved.push({
        productId: item.productId,
        variantId: variant.id,
        categoryId: product.category_id ?? null,
        brandId: product.brand_id ?? null,
        quantity: item.quantity,
        unitPrice,
        referencePrice,
        productName: product.name,
        sku: variant.sku,
      });
    }

    return resolved;
  }

  private async deductVariantStock(
    trx: DbOrTrx,
    variantId: number,
    quantity: number,
    productName: string,
  ) {
    const updated = await trx
      .updateTable('product_variants')
      .set({ stock_quantity: sql`stock_quantity - ${quantity}` })
      .where('id', '=', variantId)
      .where('tenant_id', '=', this.tenantId)
      .where('stock_quantity', '>=', quantity)
      .returning('id')
      .executeTakeFirst();

    if (!updated) {
      throw new BadRequestException(
        `Insufficient stock for ${productName}. Please refresh and try again.`,
      );
    }
  }

  private async lockOrderVariantRows(trx: Transaction<DB>, orderId: number) {
    const items = await trx
      .selectFrom('order_items')
      .select(['variant_id'])
      .where('order_id', '=', orderId)
      .execute();

    const variantIds = [
      ...new Set(items.map((item) => item.variant_id).filter((id): id is number => !!id)),
    ].sort((a, b) => a - b);

    for (const variantId of variantIds) {
      await trx
        .selectFrom('product_variants')
        .select('id')
        .where('id', '=', variantId)
        .where('tenant_id', '=', this.tenantId)
        .forUpdate()
        .executeTakeFirst();
    }
  }

  private async restoreOrderStock(trx: Transaction<DB>, orderId: number) {
    const items = await trx
      .selectFrom('order_items')
      .select(['variant_id', 'quantity'])
      .where('order_id', '=', orderId)
      .execute();

    for (const item of items) {
      if (!item.variant_id) continue;
      await trx
        .updateTable('product_variants')
        .set({ stock_quantity: sql`stock_quantity + ${item.quantity}` })
        .where('id', '=', item.variant_id)
        .where('tenant_id', '=', this.tenantId)
        .execute();
    }
  }

  private async resolveAuthenticatedCustomer(trx: Transaction<DB>, userId: number) {
    const customerRoleId = this.rolesLookup.requireIdByName(ROLE_CUSTOMER);

    const user = await trx
      .selectFrom('users')
      .select(['id', 'email', 'first_name', 'last_name', 'phone', 'role_id'])
      .where('id', '=', userId)
      .where('tenant_id', '=', this.tenantId)
      .where('is_active', '=', true)
      .executeTakeFirst();

    if (!user) {
      throw new NotFoundException('User account not found');
    }

    if (user.role_id !== customerRoleId) {
      throw new ForbiddenException('Only registered customers can place orders');
    }

    return user;
  }

  private emitOrderCreated(order: Awaited<ReturnType<OrdersService['findById']>>): void {
    try {
      const customerName = order.customerName || 'Customer';
      const orderSummary = (order.items ?? [])
        .map(
          (item) =>
            `${item.quantity}x ${item.productName} (${order.currencyCode ?? 'PKR'} ${Number(item.unitPrice).toFixed(2)})`,
        )
        .join('\n');

      this.eventEmitter.emit(
        NOTIFICATION_EVENTS.ORDER_CREATED,
        new OrderCreatedEvent(
          this.tenantId,
          order.id,
          order.orderNumber,
          order.email,
          customerName,
          Number(order.totalAmount),
          order.currencyCode ?? 'PKR',
          orderSummary,
        ),
      );
    } catch (error) {
      this.logger.warn(
        `Failed to emit order created notification for order ${order.id}`,
        error instanceof Error ? error.message : String(error),
      );
    }
  }

  private emitOrderStatusChanged(
    order: Awaited<ReturnType<OrdersService['findById']>>,
    transition: { previousStatus: string | null; nextStatus: string },
  ): void {
    try {
      const customerName = order.customerName || 'Customer';
      this.eventEmitter.emit(
        NOTIFICATION_EVENTS.ORDER_STATUS_CHANGED,
        new OrderStatusChangedEvent(
          this.tenantId,
          order.id,
          order.orderNumber,
          order.email,
          customerName,
          transition.previousStatus,
          transition.nextStatus,
          Number(order.totalAmount),
          order.currencyCode ?? 'PKR',
        ),
      );
    } catch (error) {
      this.logger.warn(
        `Failed to emit order status notification for order ${order.id}`,
        error instanceof Error ? error.message : String(error),
      );
    }
  }
}
