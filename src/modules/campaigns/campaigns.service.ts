import {
  Injectable,
  Inject,
  NotFoundException,
  ConflictException,
  BadRequestException,
} from '@nestjs/common';
import { Kysely, Transaction } from 'kysely';
import { DATABASE_CONNECTION } from '@DataAccess/database.constants';
import { DB } from '@DataAccess/database.types';
import { BaseRepository } from '@DataAccess/base.repository';
import {
  CreateCampaignDto,
  UpdateCampaignDto,
  CampaignResponseDto,
  CampaignTargetType,
} from './dto/campaign.dto';
import {
  CampaignTargetIds,
  EntityTargetType,
  emptyCampaignTargetIds,
  getTargetIdsForCampaignType,
  isEntityTargetType,
  normalizeCampaignTargetType,
  RESPONSE_KEY_BY_ENTITY,
  toEntityTargetType,
} from './campaign-target.constants';

type DbOrTrx = Kysely<DB> | Transaction<DB>;

@Injectable()
export class CampaignsService extends BaseRepository {
  constructor(@Inject(DATABASE_CONNECTION) db: Kysely<DB>) {
    super(db);
  }

  private mapToResponse(row: any, targets: CampaignTargetIds): CampaignResponseDto {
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
      categoryIds: targets.categoryIds,
      brandIds: targets.brandIds,
      productIds: targets.productIds,
      variantIds: targets.variantIds,
      createdAt: row.created_at,
    };
  }

  private async loadTargetsForCampaigns(
    campaignIds: number[],
  ): Promise<Map<number, CampaignTargetIds>> {
    const map = new Map<number, CampaignTargetIds>();
    if (!campaignIds.length) return map;

    for (const id of campaignIds) {
      map.set(id, emptyCampaignTargetIds());
    }

    const rows = await this.db
      .selectFrom('campaign_targets')
      .select(['campaign_id', 'target_type', 'target_id'])
      .where('tenant_id', '=', this.tenantId)
      .where('campaign_id', 'in', campaignIds)
      .execute();

    for (const row of rows) {
      if (!isEntityTargetType(row.target_type)) continue;
      const bucket = RESPONSE_KEY_BY_ENTITY[row.target_type];
      map.get(row.campaign_id)?.[bucket].push(row.target_id);
    }

    return map;
  }

  private async countExistingEntityIds(
    entityType: EntityTargetType,
    ids: number[],
  ): Promise<number> {
    switch (entityType) {
      case 'category':
        return (
          await this.db
            .selectFrom('categories')
            .select('id')
            .where('tenant_id', '=', this.tenantId)
            .where('id', 'in', ids)
            .where('deleted_at', 'is', null)
            .execute()
        ).length;

      case 'brand':
        return (
          await this.db
            .selectFrom('brands')
            .select('id')
            .where('tenant_id', '=', this.tenantId)
            .where('id', 'in', ids)
            .where('deleted_at', 'is', null)
            .execute()
        ).length;

      case 'product':
        return (
          await this.db
            .selectFrom('products')
            .select('id')
            .where('tenant_id', '=', this.tenantId)
            .where('id', 'in', ids)
            .where('deleted_at', 'is', null)
            .execute()
        ).length;

      case 'variant':
        return (
          await this.db
            .selectFrom('product_variants')
            .select('id')
            .where('tenant_id', '=', this.tenantId)
            .where('id', 'in', ids)
            .execute()
        ).length;
    }
  }

  private async assertTargetIds(
    targetType: CampaignTargetType,
    dto: CampaignTargetIds,
  ) {
    if (targetType === 'store') return;

    const entityType = toEntityTargetType(targetType);
    const targetIds = getTargetIdsForCampaignType(targetType, dto);

    if (!targetIds.length) {
      throw new BadRequestException(
        `At least one valid target is required for targetType "${targetType}"`,
      );
    }

    const foundCount = await this.countExistingEntityIds(entityType, targetIds);
    if (foundCount !== targetIds.length) {
      throw new BadRequestException(`One or more ${entityType} targets were not found`);
    }
  }

  private async clearTargets(db: DbOrTrx, campaignId: number) {
    await db
      .deleteFrom('campaign_targets')
      .where('tenant_id', '=', this.tenantId)
      .where('campaign_id', '=', campaignId)
      .execute();
  }

  private async syncTargets(
    db: DbOrTrx,
    campaignId: number,
    targetType: CampaignTargetType,
    dto: CampaignTargetIds,
  ) {
    await this.clearTargets(db, campaignId);
    if (targetType === 'store') return;

    const entityType = toEntityTargetType(targetType);
    const targetIds = getTargetIdsForCampaignType(targetType, dto);
    if (!targetIds.length) return;

    await db
      .insertInto('campaign_targets')
      .values(
        targetIds.map((targetId) => ({
          tenant_id: this.tenantId,
          campaign_id: campaignId,
          target_type: entityType,
          target_id: targetId,
        })),
      )
      .execute();
  }

  async findAll(): Promise<CampaignResponseDto[]> {
    const rows = await this.db
      .selectFrom('marketing_campaigns')
      .selectAll()
      .where('tenant_id', '=', this.tenantId)
      .orderBy('created_at', 'desc')
      .execute();

    const targetMap = await this.loadTargetsForCampaigns(rows.map((row) => row.id));

    return rows.map((row) =>
      this.mapToResponse(row, targetMap.get(row.id) ?? emptyCampaignTargetIds()),
    );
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

    const targetMap = await this.loadTargetsForCampaigns([campaign.id]);
    return this.mapToResponse(
      campaign,
      targetMap.get(campaign.id) ?? emptyCampaignTargetIds(),
    );
  }

  async create(dto: CreateCampaignDto): Promise<CampaignResponseDto> {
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

    const targetType = normalizeCampaignTargetType(dto.targetType);
    await this.assertTargetIds(targetType, dto);

    const campaign = await this.db.transaction().execute(async (trx) => {
      const created = await trx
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
          target_type: targetType,
          target_id: null,
        })
        .returningAll()
        .executeTakeFirstOrThrow();

      await this.syncTargets(trx, created.id, targetType, dto);
      return created;
    });

    return this.findById(campaign.id);
  }

  async update(id: number, dto: UpdateCampaignDto): Promise<CampaignResponseDto> {
    const existing = await this.findById(id);
    const targetType = dto.targetType
      ? normalizeCampaignTargetType(dto.targetType)
      : normalizeCampaignTargetType(existing.targetType);

    if (dto.targetType !== undefined) {
      await this.assertTargetIds(targetType, dto);
    }

    await this.db.transaction().execute(async (trx) => {
      const updated = await trx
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
          target_type: dto.targetType !== undefined ? targetType : undefined,
          target_id: dto.targetType !== undefined ? null : undefined,
        })
        .where('id', '=', id)
        .where('tenant_id', '=', this.tenantId)
        .returningAll()
        .executeTakeFirst();

      if (!updated) {
        throw new NotFoundException(`Campaign with ID ${id} not found`);
      }

      if (dto.targetType !== undefined) {
        await this.syncTargets(trx, id, targetType, dto);
      }
    });

    return this.findById(id);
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
