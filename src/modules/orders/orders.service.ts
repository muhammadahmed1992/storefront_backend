import {
  Injectable,
  Inject,
  BadRequestException,
  NotFoundException,
  Logger,
} from '@nestjs/common';
import { Kysely } from 'kysely';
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

const PENDING_STATUS_ID = 1;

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

    const lineItems = await this.resolveLineItems(dto.items);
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
    const orderNumber = this.generateOrderNumber();

    const order = await this.db.transaction().execute(async (trx) => {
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
          status_id: PENDING_STATUS_ID,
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
            variant_id: item.variantId ?? null,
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
    const existing = await this.db
      .selectFrom('orders')
      .select(['id', 'status_id'])
      .where('id', '=', id)
      .where('tenant_id', '=', this.tenantId)
      .executeTakeFirst();

    if (!existing) {
      throw new NotFoundException(`Order with ID ${id} not found`);
    }

    const status = await this.db
      .selectFrom('order_status')
      .select(['id', 'status'])
      .where('id', '=', statusId)
      .executeTakeFirst();

    if (!status) {
      throw new BadRequestException(`Invalid status ID ${statusId}`);
    }

    const patch: Record<string, unknown> = {
      status_id: statusId,
      updated_at: new Date(),
    };
    const label = String(status.status || '').toLowerCase();
    if (label === 'confirmed') patch.confirmed_at = new Date();
    if (label === 'shipped') patch.shipped_at = new Date();
    if (label === 'delivered') patch.delivered_at = new Date();

    await this.db
      .updateTable('orders')
      .set(patch)
      .where('id', '=', id)
      .where('tenant_id', '=', this.tenantId)
      .execute();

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

  private async resolveLineItems(items: CreateOrderDto['items']) {
    const resolved = [];

    for (const item of items) {
      const product = await this.db
        .selectFrom('products')
        .select(['id', 'name', 'is_active', 'deleted_at', 'tenant_id'])
        .where('id', '=', item.productId)
        .where('tenant_id', '=', this.tenantId)
        .executeTakeFirst();

      if (!product || product.deleted_at || !product.is_active) {
        throw new BadRequestException(`Product ${item.productId} is unavailable.`);
      }

      let variantQuery = this.db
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
        .where('tenant_id', '=', this.tenantId);

      if (item.variantId) {
        variantQuery = variantQuery.where('id', '=', item.variantId);
      } else {
        variantQuery = variantQuery.where('is_active', '=', true);
      }

      const variants = await variantQuery.execute();
      const variant = item.variantId
        ? variants[0]
        : variants.sort(
            (a, b) =>
              computeFinalPrice(Number(a.selling_price), a.discount_percent != null ? Number(a.discount_percent) : null)
              - computeFinalPrice(Number(b.selling_price), b.discount_percent != null ? Number(b.discount_percent) : null),
          )[0];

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
      const unitPrice = computeFinalPrice(
        referencePrice,
        variant.discount_percent != null ? Number(variant.discount_percent) : null,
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
}
