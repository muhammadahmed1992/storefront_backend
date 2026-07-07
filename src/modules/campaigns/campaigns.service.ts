import { Injectable, Inject, NotFoundException, ConflictException } from '@nestjs/common';
import { Kysely } from 'kysely';
import { DATABASE_CONNECTION } from '@DataAccess/database.constants';
import { DB } from '@DataAccess/database.types';
import { BaseRepository } from '@DataAccess/base.repository';
import { CreateCampaignDto, UpdateCampaignDto, CampaignResponseDto } from './dto/campaign.dto';

@Injectable()
export class CampaignsService extends BaseRepository {
  constructor(@Inject(DATABASE_CONNECTION) db: Kysely<DB>) {
    super(db);
  }

  private mapToResponse(row: any): CampaignResponseDto {
    return {
      id: row.id,
      title: row.title,
      description: row.description,
      type: row.type,
      code: row.code,
      discountType: row.discount_type,
      discountValue: row.discount_value,
      minOrderAmount: row.min_order_amount,
      maxDiscountAmount: row.max_discount_amount,
      validFrom: row.valid_from,
      validUntil: row.valid_until,
      isActive: row.is_active ?? true,
      targetType: row.target_type,
      targetId: row.target_id,
      createdAt: row.created_at,
    };
  }

  async findAll(): Promise<CampaignResponseDto[]> {
    const rows = await this.db
      .selectFrom('marketing_campaigns')
      .selectAll()
      .where('tenant_id', '=', this.tenantId)
      .orderBy('created_at', 'desc')
      .execute();
    
    return rows.map(row => this.mapToResponse(row));
  }

  async findById(id: number): Promise<CampaignResponseDto> {
    const campaign = await this.db
      .selectFrom('marketing_campaigns')
      .selectAll()
      .where('id', '=', id)
      .where('tenant_id', '=', this.tenantId)
      .executeTakeFirst();

    if (!campaign) {
      throw new NotFoundException(`Campaign with ID ${id} not found`);
    }

    return this.mapToResponse(campaign);
  }

  async create(dto: CreateCampaignDto): Promise<CampaignResponseDto> {
    // Check for duplicate code if provided
    if (dto.code) {
      const existing = await this.db
        .selectFrom('marketing_campaigns')
        .select('id')
        .where('tenant_id', '=', this.tenantId)
        .where('code', '=', dto.code)
        .executeTakeFirst();

      if (existing) {
        throw new ConflictException(`Campaign with code "${dto.code}" already exists`);
      }
    }

    const campaign = await this.db
      .insertInto('marketing_campaigns')
      .values({
        tenant_id: this.tenantId,
        title: dto.title,
        description: dto.description || null,
        type: dto.type,
        code: dto.code || null,
        discount_type: dto.discountType,
        discount_value: String(dto.discountValue),
        min_order_amount: dto.minOrderAmount ? String(dto.minOrderAmount) : '0.00',
        max_discount_amount: dto.maxDiscountAmount ? String(dto.maxDiscountAmount) : null,
        valid_from: dto.validFrom,
        valid_until: dto.validUntil,
        is_active: dto.isActive !== undefined ? dto.isActive : true,
        target_type: dto.targetType || 'all',
        target_id: dto.targetId || null,
      })
      .returningAll()
      .executeTakeFirstOrThrow();

    return this.mapToResponse(campaign);
  }

  async update(id: number, dto: UpdateCampaignDto): Promise<CampaignResponseDto> {
    await this.findById(id);

    const updated = await this.db
      .updateTable('marketing_campaigns')
      .set({
        title: dto.title,
        description: dto.description,
        discount_type: dto.discountType,
        discount_value: dto.discountValue ? String(dto.discountValue) : undefined,
        min_order_amount: dto.minOrderAmount ? String(dto.minOrderAmount) : undefined,
        max_discount_amount: dto.maxDiscountAmount ? String(dto.maxDiscountAmount) : undefined,
        valid_from: dto.validFrom,
        valid_until: dto.validUntil,
        is_active: dto.isActive,
      })
      .where('id', '=', id)
      .where('tenant_id', '=', this.tenantId)
      .returningAll()
      .executeTakeFirst();

    if (!updated) {
      throw new NotFoundException(`Campaign with ID ${id} not found`);
    }

    return this.mapToResponse(updated);
  }

  async delete(id: number): Promise<void> {
    const result = await this.db
      .deleteFrom('marketing_campaigns')
      .where('id', '=', id)
      .where('tenant_id', '=', this.tenantId)
      .executeTakeFirst();

    if (result.numDeletedRows === 0n) {
      throw new NotFoundException(`Campaign with ID ${id} not found`);
    }
  }
}
