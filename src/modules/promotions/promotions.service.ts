import { Injectable, Inject, NotFoundException, ConflictException } from '@nestjs/common';
import { Kysely } from 'kysely';
import { DATABASE_CONNECTION } from '@DataAccess/database.constants';
import { DB } from '@DataAccess/database.types';
import { BaseRepository } from '@DataAccess/base.repository';
import { CreatePromoCodeDto, UpdatePromoCodeDto, PromoCodeResponseDto } from './dto/promo-code.dto';

@Injectable()
export class PromotionsService extends BaseRepository {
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
      createdAt: row.created_at,
    };
  }

  async findAll(): Promise<PromoCodeResponseDto[]> {
    const rows = await this.db
      .selectFrom('promo_codes')
      .selectAll()
      .where('tenant_id', '=', this.tenantId)
      .orderBy('created_at', 'desc')
      .execute();
    
    return rows.map(row => this.mapToResponse(row));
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

  async create(dto: CreatePromoCodeDto): Promise<PromoCodeResponseDto> {
    const existing = await this.db
      .selectFrom('promo_codes')
      .select('id')
      .where('tenant_id', '=', this.tenantId)
      .where('code', '=', dto.code.toUpperCase())
      .executeTakeFirst();

    if (existing) {
      throw new ConflictException(`Promo code "${dto.code}" already exists`);
    }

    const promoCode = await this.db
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
      })
      .returningAll()
      .executeTakeFirstOrThrow();

    return this.mapToResponse(promoCode);
  }

  async update(id: number, dto: UpdatePromoCodeDto): Promise<PromoCodeResponseDto> {
    await this.findById(id);

    const updated = await this.db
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
      .executeTakeFirst();

    if (!updated) {
      throw new NotFoundException(`Promo code with ID ${id} not found`);
    }

    return this.mapToResponse(updated);
  }

  async delete(id: number): Promise<void> {
    const result = await this.db
      .deleteFrom('promo_codes')
      .where('id', '=', id)
      .where('tenant_id', '=', this.tenantId)
      .executeTakeFirst();

    if (result.numDeletedRows === 0n) {
      throw new NotFoundException(`Promo code with ID ${id} not found`);
    }
  }
}
