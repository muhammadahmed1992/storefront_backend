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

type DbOrTrx = Kysely<DB> | Transaction<DB>;

interface CampaignTargets {
  categoryIds: number[];
  brandIds: number[];
  productIds: number[];
  variantIds: number[];
}

@Injectable()
export class CampaignsService extends BaseRepository {
  constructor(@Inject(DATABASE_CONNECTION) db: Kysely<DB>) {
    super(db);
  }

  private mapToResponse(row: any, targets: CampaignTargets): CampaignResponseDto {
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

  private normalizeTargetType(targetType?: string): CampaignTargetType {
    const legacyMap: Record<string, CampaignTargetType> = {
      all: 'store',
      global: 'store',
      category: 'categories',
      brand: 'brands',
      product: 'products',
      variant: 'variants',
    };
    return legacyMap[targetType ?? ''] ?? (targetType as CampaignTargetType) ?? 'store';
  }

  private async loadTargetsForCampaigns(
    campaignIds: number[],
  ): Promise<Map<number, CampaignTargets>> {
    const map = new Map<number, CampaignTargets>();
    if (!campaignIds.length) return map;

    for (const id of campaignIds) {
      map.set(id, {
        categoryIds: [],
        brandIds: [],
        productIds: [],
        variantIds: [],
      });
    }

    const [categories, brands, products, variants] = await Promise.all([
      this.db
        .selectFrom('campaign_category_targets')
        .select(['campaign_id', 'category_id'])
        .where('tenant_id', '=', this.tenantId)
        .where('campaign_id', 'in', campaignIds)
        .execute(),
      this.db
        .selectFrom('campaign_brand_targets')
        .select(['campaign_id', 'brand_id'])
        .where('tenant_id', '=', this.tenantId)
        .where('campaign_id', 'in', campaignIds)
        .execute(),
      this.db
        .selectFrom('campaign_product_targets')
        .select(['campaign_id', 'product_id'])
        .where('tenant_id', '=', this.tenantId)
        .where('campaign_id', 'in', campaignIds)
        .execute(),
      this.db
        .selectFrom('campaign_variant_targets')
        .select(['campaign_id', 'variant_id'])
        .where('tenant_id', '=', this.tenantId)
        .where('campaign_id', 'in', campaignIds)
        .execute(),
    ]);

    for (const row of categories) {
      map.get(row.campaign_id)?.categoryIds.push(row.category_id);
    }
    for (const row of brands) {
      map.get(row.campaign_id)?.brandIds.push(row.brand_id);
    }
    for (const row of products) {
      map.get(row.campaign_id)?.productIds.push(row.product_id);
    }
    for (const row of variants) {
      map.get(row.campaign_id)?.variantIds.push(row.variant_id);
    }

    return map;
  }

  private async assertTargetIds(
    targetType: CampaignTargetType,
    dto: Pick<
      CreateCampaignDto,
      'categoryIds' | 'brandIds' | 'productIds' | 'variantIds'
    >,
  ) {
    if (targetType === 'store') return;

    const requiredIds =
      targetType === 'categories'
        ? dto.categoryIds
        : targetType === 'brands'
          ? dto.brandIds
          : targetType === 'products'
            ? dto.productIds
            : dto.variantIds;

    if (!requiredIds?.length) {
      throw new BadRequestException(
        `At least one target is required for targetType "${targetType}"`,
      );
    }

    if (targetType === 'categories') {
      const rows = await this.db
        .selectFrom('categories')
        .select('id')
        .where('tenant_id', '=', this.tenantId)
        .where('id', 'in', requiredIds)
        .where('deleted_at', 'is', null)
        .execute();
      if (rows.length !== requiredIds.length) {
        throw new BadRequestException('One or more categories were not found');
      }
      return;
    }

    if (targetType === 'brands') {
      const rows = await this.db
        .selectFrom('brands')
        .select('id')
        .where('tenant_id', '=', this.tenantId)
        .where('id', 'in', requiredIds)
        .where('deleted_at', 'is', null)
        .execute();
      if (rows.length !== requiredIds.length) {
        throw new BadRequestException('One or more brands were not found');
      }
      return;
    }

    if (targetType === 'products') {
      const rows = await this.db
        .selectFrom('products')
        .select('id')
        .where('tenant_id', '=', this.tenantId)
        .where('id', 'in', requiredIds)
        .where('deleted_at', 'is', null)
        .execute();
      if (rows.length !== requiredIds.length) {
        throw new BadRequestException('One or more products were not found');
      }
      return;
    }

    const rows = await this.db
      .selectFrom('product_variants')
      .select('id')
      .where('tenant_id', '=', this.tenantId)
      .where('id', 'in', requiredIds)
      .execute();
    if (rows.length !== requiredIds.length) {
      throw new BadRequestException('One or more variants were not found');
    }
  }

  private async clearTargets(db: DbOrTrx, campaignId: number) {
    await db
      .deleteFrom('campaign_category_targets')
      .where('tenant_id', '=', this.tenantId)
      .where('campaign_id', '=', campaignId)
      .execute();
    await db
      .deleteFrom('campaign_brand_targets')
      .where('tenant_id', '=', this.tenantId)
      .where('campaign_id', '=', campaignId)
      .execute();
    await db
      .deleteFrom('campaign_product_targets')
      .where('tenant_id', '=', this.tenantId)
      .where('campaign_id', '=', campaignId)
      .execute();
    await db
      .deleteFrom('campaign_variant_targets')
      .where('tenant_id', '=', this.tenantId)
      .where('campaign_id', '=', campaignId)
      .execute();
  }

  private async syncTargets(
    db: DbOrTrx,
    campaignId: number,
    targetType: CampaignTargetType,
    dto: Pick<
      CreateCampaignDto,
      'categoryIds' | 'brandIds' | 'productIds' | 'variantIds'
    >,
  ) {
    await this.clearTargets(db, campaignId);

    if (targetType === 'store') return;

    if (targetType === 'categories' && dto.categoryIds?.length) {
      await db
        .insertInto('campaign_category_targets')
        .values(
          dto.categoryIds.map((categoryId) => ({
            tenant_id: this.tenantId,
            campaign_id: campaignId,
            category_id: categoryId,
          })),
        )
        .execute();
      return;
    }

    if (targetType === 'brands' && dto.brandIds?.length) {
      await db
        .insertInto('campaign_brand_targets')
        .values(
          dto.brandIds.map((brandId) => ({
            tenant_id: this.tenantId,
            campaign_id: campaignId,
            brand_id: brandId,
          })),
        )
        .execute();
      return;
    }

    if (targetType === 'products' && dto.productIds?.length) {
      await db
        .insertInto('campaign_product_targets')
        .values(
          dto.productIds.map((productId) => ({
            tenant_id: this.tenantId,
            campaign_id: campaignId,
            product_id: productId,
          })),
        )
        .execute();
      return;
    }

    if (targetType === 'variants' && dto.variantIds?.length) {
      await db
        .insertInto('campaign_variant_targets')
        .values(
          dto.variantIds.map((variantId) => ({
            tenant_id: this.tenantId,
            campaign_id: campaignId,
            variant_id: variantId,
          })),
        )
        .execute();
    }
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
      this.mapToResponse(row, targetMap.get(row.id) ?? {
        categoryIds: [],
        brandIds: [],
        productIds: [],
        variantIds: [],
      }),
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
      targetMap.get(campaign.id) ?? {
        categoryIds: [],
        brandIds: [],
        productIds: [],
        variantIds: [],
      },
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

    const targetType = this.normalizeTargetType(dto.targetType);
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
      ? this.normalizeTargetType(dto.targetType)
      : this.normalizeTargetType(existing.targetType);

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
