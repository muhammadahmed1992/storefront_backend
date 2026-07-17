import {
  Injectable,
  Inject,
  BadRequestException,
  NotFoundException,
  Logger,
} from '@nestjs/common';
import { Kysely, Transaction, sql } from 'kysely';
import { DATABASE_CONNECTION } from '@DataAccess/database.constants';
import { DB } from '@DataAccess/database.types';
import { BaseRepository } from '@DataAccess/base.repository';
import { CreateOrderDto } from './dto/create-order.dto';
import { RolesLookupService } from '@Common/services/roles-lookup.service';
import { ROLE_CUSTOMER } from '@Common/constants/roles.constants';
import { computeFinalPrice, roundMoney } from '../products/utils/pricing.util';
import { PromotionsService } from '../promotions/promotions.service';
import { normalizePagination, buildPaginationMeta } from '@Common/query/pagination.util';
import { buildPaginatedResponse } from '@Common/query/query-response.util';
import { ListQueryDto } from '@Common/query/list-query.dto';
import {
  assertValidOrderTransition,
  ORDER_STATUS_IDS,
  ORDER_STATUS_LABELS,
  shouldRestoreInventoryOnCancel,
} from '@Common/utils/order-lifecycle';
import { logTransactionFailure } from '@Common/utils/lifecycle-log.util';
import { runDbOperation } from '@Common/utils/database-error.util';

type DbOrTrx = Kysely<DB> | Transaction<DB>;

interface ResolvedLineItem {
  productId: number;
  variantId: number;
  quantity: number;
  unitPrice: number;
  referencePrice: number;
  productName: string;
  sku: string;
}

@Injectable()
export class OrdersService extends BaseRepository {
  private readonly logger = new Logger(OrdersService.name);

  constructor(
    @Inject(DATABASE_CONNECTION) db: Kysely<DB>,
    private readonly rolesLookup: RolesLookupService,
    private readonly promotionsService: PromotionsService,
  ) {
    super(db);
  }

  async create(dto: CreateOrderDto) {
    if (dto.paymentMethod !== 'cod') {
      throw new BadRequestException('Only cash on delivery is supported.');
    }

    const normalizedItems = this.normalizeOrderItems(dto.items);
    const orderNumber = this.generateOrderNumber();

    const order = await runDbOperation(
      () =>
        this.db.transaction().execute(async (trx) => {
          const lineItems = await this.lockAndResolveLineItems(trx, normalizedItems);
          const subtotal = roundMoney(
            lineItems.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0),
          );

          let promoDiscount = 0;
          let appliedPromoCode: string | null = null;
          if (dto.promoCode) {
            const promo = await this.promotionsService.validateForCheckout(dto.promoCode, subtotal);
            promoDiscount = promo.discountAmount;
            appliedPromoCode = promo.code;
          }

          const totalAmount = roundMoney(Math.max(0, subtotal - promoDiscount));

          for (const item of lineItems) {
            await this.deductVariantStock(trx, item.variantId, item.quantity, item.productName);
          }

          const customerRoleId = this.rolesLookup.requireIdByName(ROLE_CUSTOMER);
          const guestEmail =
            dto.email?.toLowerCase().trim()
            || `guest+${Date.now()}@checkout.local`;

          const user = await trx
            .insertInto('users')
            .values({
              tenant_id: this.tenantId,
              email: guestEmail,
              first_name: dto.customerName.trim(),
              last_name: null,
              phone: dto.phone.trim(),
              password_hash: null,
              role_id: customerRoleId,
              is_active: true,
            })
            .returning(['id'])
            .executeTakeFirstOrThrow();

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
            dto.deliveryType ? `Delivery: ${dto.deliveryType}` : null,
            'Payment: Cash on delivery',
            appliedPromoCode ? `Promo: ${appliedPromoCode} (-${promoDiscount.toFixed(2)})` : null,
          ].filter(Boolean);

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
              currency_id: 1,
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

          if (appliedPromoCode) {
            const promoRow = await trx
              .selectFrom('promo_codes')
              .select(['used_count'])
              .where('tenant_id', '=', this.tenantId)
              .where('code', '=', appliedPromoCode)
              .executeTakeFirst();

            await trx
              .updateTable('promo_codes')
              .set({ used_count: Number(promoRow?.used_count ?? 0) + 1 })
              .where('tenant_id', '=', this.tenantId)
              .where('code', '=', appliedPromoCode)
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
    return this.findById(order.id);
  }

  async findAll(query: ListQueryDto) {
    const { page, limit, offset } = normalizePagination(query.page, query.limit);

    let base = this.db
      .selectFrom('orders as o')
      .innerJoin('users as u', 'u.id', 'o.user_id')
      .leftJoin('order_status as os', 'os.id', 'o.status_id')
      .where('o.tenant_id', '=', this.tenantId);

    const countRow = await base
      .select((eb) => eb.fn.count<number>('o.id').as('total'))
      .executeTakeFirst();
    const total = Number(countRow?.total ?? 0);

    const rows = await base
      .select([
        'o.id',
        'o.order_number',
        'o.total_amount',
        'o.status_id',
        'o.notes',
        'o.created_at',
        'o.updated_at',
        'u.first_name',
        'u.phone',
        'u.email',
        'os.status as status_label',
      ])
      .orderBy('o.created_at', 'desc')
      .limit(limit)
      .offset(offset)
      .execute();

    const data = rows.map((row) => this.mapOrderRow(row));
    return buildPaginatedResponse(data, buildPaginationMeta(page, limit, total));
  }

  async findById(id: number) {
    const row = await this.db
      .selectFrom('orders as o')
      .innerJoin('users as u', 'u.id', 'o.user_id')
      .leftJoin('order_status as os', 'os.id', 'o.status_id')
      .select([
        'o.id',
        'o.order_number',
        'o.total_amount',
        'o.status_id',
        'o.notes',
        'o.created_at',
        'o.updated_at',
        'u.first_name',
        'u.phone',
        'u.email',
        'os.status as status_label',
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

  async updateStatus(id: number, statusId: number) {
    await runDbOperation(
      () =>
        this.db.transaction().execute(async (trx) => {
          const existing = await trx
            .selectFrom('orders as o')
            .leftJoin('order_status as os', 'os.id', 'o.status_id')
            .select(['o.id', 'o.status_id', 'os.status as current_status'])
            .where('o.id', '=', id)
            .where('o.tenant_id', '=', this.tenantId)
            .forUpdate()
            .executeTakeFirst();

          if (!existing) {
            throw new NotFoundException(`Order with ID ${id} not found`);
          }

          if (existing.status_id === statusId) {
            return;
          }

          const status = await trx
            .selectFrom('order_status')
            .select(['id', 'status'])
            .where('id', '=', statusId)
            .executeTakeFirst();

          if (!status) {
            throw new BadRequestException(`Invalid status ID ${statusId}`);
          }

          assertValidOrderTransition(existing.current_status, status.status);

          if (shouldRestoreInventoryOnCancel(existing.current_status, status.status)) {
            await this.restoreOrderStock(trx, id);
          }

          const patch: Record<string, unknown> = {
            status_id: statusId,
            updated_at: new Date(),
          };
          const label = String(status.status || '').toLowerCase();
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
        }),
      { entity: 'order' },
    ).catch((error) => {
      logTransactionFailure(this.logger, 'order', 'updateStatus', error);
      throw error;
    });

    return this.findById(id);
  }

  private mapOrderRow(row: any) {
    return {
      id: row.id,
      orderNumber: row.order_number,
      order_number: row.order_number,
      totalAmount: Number(row.total_amount),
      total_amount: Number(row.total_amount),
      statusId: row.status_id,
      status_id: row.status_id,
      status: row.status_label,
      customerName: row.first_name,
      customer_name: row.first_name,
      phone: row.phone,
      email: row.email,
      notes: row.notes,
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

  private async lockAndResolveLineItems(
    trx: Transaction<DB>,
    items: Array<{ productId: number; variantId?: number; quantity: number }>,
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

      const product = await trx
        .selectFrom('products')
        .select(['id', 'name', 'is_active', 'deleted_at'])
        .where('id', '=', item.productId)
        .where('tenant_id', '=', this.tenantId)
        .forUpdate()
        .executeTakeFirst();

      if (!product || product.deleted_at || !product.is_active) {
        throw new BadRequestException(`Product ${item.productId} is unavailable.`);
      }

      let variant;
      if (item.variantId) {
        variant = await trx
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
          .where('tenant_id', '=', this.tenantId)
          .forUpdate()
          .executeTakeFirst();
      } else {
        const variants = await trx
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
          .where('is_active', '=', true)
          .forUpdate()
          .execute();

        variant = variants.sort(
          (a, b) =>
            computeFinalPrice(
              Number(a.selling_price),
              a.discount_percent != null ? Number(a.discount_percent) : null,
              { discountsEnabled: this.hasFeature('discounts') },
            )
            - computeFinalPrice(
              Number(b.selling_price),
              b.discount_percent != null ? Number(b.discount_percent) : null,
              { discountsEnabled: this.hasFeature('discounts') },
            ),
        )[0];
      }

      if (!variant || !variant.is_active) {
        throw new BadRequestException(`Variant for product ${item.productId} is unavailable.`);
      }

      const stock = Number(variant.stock_quantity ?? 0);
      if (stock < item.quantity) {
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
}
