import {
  Injectable,
  Inject,
  NotFoundException,
  Logger,
  BadRequestException,
} from '@nestjs/common';
import { Kysely } from 'kysely';
import { DATABASE_CONNECTION } from '@DataAccess/database.constants';
import { DB } from '@DataAccess/database.types';
import { BaseRepository } from '@DataAccess/base.repository';
import { CreatePromoCodeDto, UpdatePromoCodeDto, PromoCodeResponseDto } from './dto/promo-code.dto';
import { applyNotDeleted } from '@Common/utils/soft-delete';
import {
  applyCatalogLifecycleFilter,
  getPromoDisplayStatus,
  parseCatalogLifecycleFilter,
} from '@Common/utils/marketing-lifecycle';
import { runDbOperation } from '@Common/utils/database-error.util';
import { assertNotArchived, assertRestorable } from '@Common/utils/lifecycle-guards.util';
import { logLifecycleAction, logTransactionFailure } from '@Common/utils/lifecycle-log.util';
import { PromoListQueryDto, PROMO_SORT_FIELDS } from './dto/promo-list-query.dto';
import { normalizePagination, buildPaginationMeta } from '@Common/query/pagination.util';
import { resolveSort } from '@Common/query/sorting.util';
import { applySearchFilter } from '@Common/query/search.util';
import { buildPaginatedResponse } from '@Common/query/query-response.util';
import { roundMoney } from '../products/utils/pricing.util';

@Injectable()
export class PromotionsService extends BaseRepository {
  private readonly logger = new Logger(PromotionsService.name);

  constructor(@Inject(DATABASE_CONNECTION) db: Kysely<DB>) {
    super(db);
  }

  private mapToResponse(row: any): PromoCodeResponseDto {
    return {
      id: row.id,
      code: row.code,
      discountType: row.discount_type,
      discountValue: row.discount_value,
      minOrderAmount: row.min_order_amount,
      maxUses: row.max_uses,
      usedCount: row.used_count ?? 0,
      validFrom: row.valid_from,
      validUntil: row.valid_until,
      isActive: row.is_active ?? true,
      status: getPromoDisplayStatus(row),
      deletedAt: row.deleted_at ?? null,
      createdAt: row.created_at,
    };
  }

  async findAll(query: PromoListQueryDto) {
    const status = parseCatalogLifecycleFilter(query.status);
    const { page, limit, offset } = normalizePagination(query.page, query.limit);
    const sort = resolveSort(
      query.sort,
      query.order,
      PROMO_SORT_FIELDS,
      'created_at',
      'desc',
    );

    let base = this.db
      .selectFrom('promo_codes')
      .where('tenant_id', '=', this.tenantId);

    base = applyCatalogLifecycleFilter(base, status);

    base = applySearchFilter(base, query.search, (q, pattern) =>
      q.where('code', 'ilike', pattern),
    );

    const countRow = await base
      .select((eb) => eb.fn.count<number>('id').as('total'))
      .executeTakeFirst();
    const total = Number(countRow?.total ?? 0);

    const rows = await base
      .selectAll()
      .orderBy(sort.field as 'created_at', sort.order)
      .limit(limit)
      .offset(offset)
      .execute();

    const data = rows.map((row) => this.mapToResponse(row));
    return buildPaginatedResponse(data, buildPaginationMeta(page, limit, total));
  }

  async findById(id: number): Promise<PromoCodeResponseDto> {
    const promoCode = await this.db
      .selectFrom('promo_codes')
      .selectAll()
      .where('id', '=', id)
      .where('tenant_id', '=', this.tenantId)
      .executeTakeFirst();

    if (!promoCode) {
      throw new NotFoundException(`Promo code with ID ${id} not found`);
    }

    return this.mapToResponse(promoCode);
  }

  async validateForCheckout(code: string, subtotal: number) {
    const normalized = String(code || '').trim().toUpperCase();
    if (!normalized) {
      throw new BadRequestException('Promo code is required.');
    }

    const row = await this.db
      .selectFrom('promo_codes')
      .selectAll()
      .where('tenant_id', '=', this.tenantId)
      .where('code', '=', normalized)
      .executeTakeFirst();

    if (!row) {
      throw new BadRequestException('Invalid promo code.');
    }

    const status = getPromoDisplayStatus(row);
    if (status !== 'active') {
      throw new BadRequestException(`Promo code is ${status}.`);
    }

    const minOrder = Number(row.min_order_amount ?? 0);
    if (subtotal < minOrder) {
      throw new BadRequestException(
        `Minimum order value of ${minOrder.toFixed(2)} required for this promo code.`,
      );
    }

    const discountValue = Number(row.discount_value);
    let discountAmount = 0;
    if (row.discount_type === 'fixed_amount') {
      discountAmount = discountValue;
    } else {
      discountAmount = subtotal * (discountValue / 100);
    }
    discountAmount = roundMoney(Math.min(discountAmount, subtotal));
    const totalAfterDiscount = roundMoney(Math.max(0, subtotal - discountAmount));

    return {
      code: row.code,
      discountType: row.discount_type,
      discountValue,
      discountAmount,
      subtotal: roundMoney(subtotal),
      totalAfterDiscount,
    };
  }

  async create(dto: CreatePromoCodeDto): Promise<PromoCodeResponseDto> {
    try {
      const promoCode = await runDbOperation(
        () =>
          this.db
            .insertInto('promo_codes')
            .values({
              tenant_id: this.tenantId,
              code: dto.code.toUpperCase(),
              discount_type: dto.discountType,
              discount_value: String(dto.discountValue),
              min_order_amount: dto.minOrderAmount ? String(dto.minOrderAmount) : '0',
              max_uses: dto.maxUses || null,
              used_count: 0,
              valid_from: dto.validFrom || null,
              valid_until: dto.validUntil || null,
              is_active: dto.isActive !== undefined ? dto.isActive : true,
              deleted_at: null,
            })
            .returningAll()
            .executeTakeFirstOrThrow(),
        { entity: 'promo_code' },
      );

      logLifecycleAction(this.logger, 'promo_code', 'create', promoCode.id, this.tenantId);
      return this.mapToResponse(promoCode);
    } catch (error) {
      logTransactionFailure(this.logger, 'promo_code', 'create', error);
      throw error;
    }
  }

  async update(id: number, dto: UpdatePromoCodeDto): Promise<PromoCodeResponseDto> {
    const existingRow = await this.db
      .selectFrom('promo_codes')
      .selectAll()
      .where('id', '=', id)
      .where('tenant_id', '=', this.tenantId)
      .executeTakeFirst();

    if (!existingRow) {
      throw new NotFoundException(`Promo code with ID ${id} not found`);
    }
    assertNotArchived(existingRow, 'updated', 'promo codes');

    try {
      const updated = await runDbOperation(
        () =>
          this.db
            .updateTable('promo_codes')
            .set({
              discount_type: dto.discountType,
              discount_value: dto.discountValue ? String(dto.discountValue) : undefined,
              min_order_amount: dto.minOrderAmount ? String(dto.minOrderAmount) : undefined,
              max_uses: dto.maxUses,
              valid_from: dto.validFrom,
              valid_until: dto.validUntil,
              is_active: dto.isActive,
            })
            .where('id', '=', id)
            .where('tenant_id', '=', this.tenantId)
            .returningAll()
            .executeTakeFirst(),
        { entity: 'promo_code' },
      );

      if (!updated) {
        throw new NotFoundException(`Promo code with ID ${id} not found`);
      }

      logLifecycleAction(this.logger, 'promo_code', 'update', id, this.tenantId);
      return this.mapToResponse(updated);
    } catch (error) {
      logTransactionFailure(this.logger, 'promo_code', 'update', error);
      throw error;
    }
  }

  async archive(id: number): Promise<PromoCodeResponseDto> {
    const row = await applyNotDeleted(
      this.db
        .updateTable('promo_codes')
        .set({ deleted_at: new Date(), is_active: false })
        .where('id', '=', id)
        .where('tenant_id', '=', this.tenantId),
    )
      .returning('id')
      .executeTakeFirst();

    if (!row) {
      throw new NotFoundException(`Promo code with ID ${id} not found`);
    }

    logLifecycleAction(this.logger, 'promo_code', 'archive', id, this.tenantId);
    return this.findById(id);
  }

  /** @deprecated Use archive() — DELETE endpoint archives instead of hard-deleting. */
  async delete(id: number): Promise<PromoCodeResponseDto> {
    return this.archive(id);
  }

  async restore(id: number): Promise<PromoCodeResponseDto> {
    const existing = await this.db
      .selectFrom('promo_codes')
      .select(['id', 'deleted_at'])
      .where('id', '=', id)
      .where('tenant_id', '=', this.tenantId)
      .executeTakeFirst();

    if (!existing) {
      throw new NotFoundException(`Promo code with ID ${id} not found`);
    }
    assertRestorable(existing, 'promo codes');

    try {
      await runDbOperation(
        () =>
          this.db
            .updateTable('promo_codes')
            .set({ deleted_at: null, is_active: true })
            .where('id', '=', id)
            .where('tenant_id', '=', this.tenantId)
            .execute(),
        { entity: 'promo_code', restore: true },
      );

      logLifecycleAction(this.logger, 'promo_code', 'restore', id, this.tenantId);
      return this.findById(id);
    } catch (error) {
      logTransactionFailure(this.logger, 'promo_code', 'restore', error);
      throw error;
    }
  }
}
