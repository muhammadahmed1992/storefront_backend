import {
  Injectable,
  Inject,
  NotFoundException,
  BadRequestException,
  Logger,
  Optional,
  forwardRef,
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
  CampaignTargetIdsInput,
  EntityTargetType,
  dedupePositiveIntIds,
  emptyCampaignTargetIds,
  getTargetIdsForCampaignType,
  IDS_KEY_BY_CAMPAIGN_TARGET,
  isEntityTargetType,
  normalizeCampaignTargetType,
  RESPONSE_KEY_BY_ENTITY,
  toEntityTargetType,
} from './campaign-target.constants';
import { applyNotDeleted } from '@Common/utils/soft-delete';
import { getCampaignDisplayStatus } from '@Common/utils/marketing-lifecycle';
import { runDbOperation } from '@Common/utils/database-error.util';
import { assertNotArchived, assertRestorable } from '@Common/utils/lifecycle-guards.util';
import { logLifecycleAction, logTransactionFailure } from '@Common/utils/lifecycle-log.util';
import { TenantOwnershipService } from '@Common/services/tenant-ownership.service';
import { CampaignListQueryDto } from './dto/campaign-list-query.dto';
import { buildPaginatedResponse } from '@Common/query/query-response.util';
import { ParsedQuery } from '@Common/query/parsed-query.types';
import { resolveCampaignListQuery } from './query/campaign-list-query.resolver';
import { CampaignsRepository } from './campaigns.repository';
import { computeDiscountAmount, assertPositiveDiscount } from '@Common/utils/discount.util';
import { isTenantFeatureEnabled } from '@Common/utils/tenant-features.util';
import { roundMoney } from '../products/utils/pricing.util';
import { generateSlug } from '../products/utils/slug.util';
import { ProductsService } from '../products/products.service';
import { ProductListQueryDto } from '../products/dto/product-list-query.dto';
import { CategoriesService } from '../categories/categories.service';
import { BrandsService } from '../brands/brands.service';
import { HtmlCacheInvalidationService } from '@Modules/storefront-html/services/html-cache-invalidation.service';
import { invalidateCampaignStorefrontHtmlCache } from '@Common/utils/invalidate-campaign-html-cache.util';

type DbOrTrx = Kysely<DB> | Transaction<DB>;

export interface CampaignCheckoutLineItem {
  productId: number;
  variantId: number;
  categoryId: number | null;
  brandId: number | null;
  quantity: number;
  unitPrice: number;
}

export interface CampaignCheckoutDiscount {
  discountAmount: number;
  campaignId: number | null;
  campaignTitle: string | null;
  campaignCode: string | null;
}

@Injectable()
export class CampaignsService extends BaseRepository {
  private readonly logger = new Logger(CampaignsService.name);

  constructor(
    @Inject(DATABASE_CONNECTION) db: Kysely<DB>,
    private readonly ownership: TenantOwnershipService,
    private readonly repository: CampaignsRepository,
    @Inject(forwardRef(() => ProductsService))
    private readonly productsService: ProductsService,
    @Optional()
    private readonly categoriesService?: CategoriesService,
    @Optional()
    private readonly brandsService?: BrandsService,
    @Optional()
    private readonly htmlCacheInvalidation?: HtmlCacheInvalidationService,
  ) {
    super(db);
  }

  private async invalidateCampaignHtmlPages(
    campaign: CampaignResponseDto,
    options: { previousSlug?: string | null } = {},
  ): Promise<void> {
    await invalidateCampaignStorefrontHtmlCache(
      this.htmlCacheInvalidation,
      this.tenantId,
      {
        slug: campaign.slug,
        targetType: campaign.targetType,
        categoryIds: campaign.categoryIds,
        brandIds: campaign.brandIds,
        productIds: campaign.productIds,
      },
      {
        categoriesService: this.categoriesService,
        brandsService: this.brandsService,
        productsService: this.productsService,
      },
      options,
    );
  }

  private mapToResponse(row: any, targets: CampaignTargetIds): CampaignResponseDto {
    return {
      id: row.id,
      title: row.title,
      slug: row.slug ?? generateSlug(row.title),
      description: row.description,
      imageUrl: row.image_url ?? null,
      priority: Number(row.priority ?? 0),
      type: row.type,
      code: row.code,
      discountType: row.discount_type,
      discountValue: row.discount_value,
      minOrderAmount: row.min_order_amount,
      maxDiscountAmount: row.max_discount_amount,
      validFrom: row.valid_from,
      validUntil: row.valid_until,
      isActive: row.is_active ?? true,
      status: getCampaignDisplayStatus(row),
      deletedAt: row.deleted_at ?? null,
      targetType: row.target_type,
      categoryIds: targets.categoryIds,
      brandIds: targets.brandIds,
      productIds: targets.productIds,
      variantIds: targets.variantIds,
      createdAt: row.created_at,
    };
  }

  private sortStorefrontRows(rows: any[]): any[] {
    return [...rows].sort((a, b) => {
      const pa = Number(a.priority ?? 0);
      const pb = Number(b.priority ?? 0);
      if (pb !== pa) return pb - pa;
      const fa = new Date(a.valid_from).getTime();
      const fb = new Date(b.valid_from).getTime();
      if (fb !== fa) return fb - fa;
      return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
    });
  }

  private async resolveUniqueSlug(
    title: string,
    explicit?: string,
    excludeId?: number,
  ): Promise<string> {
    const base = (explicit?.trim() || generateSlug(title) || `campaign-${Date.now()}`).slice(
      0,
      200,
    );
    let candidate = base;
    let suffix = 1;

    while (true) {
      let query = this.db
        .selectFrom('marketing_campaigns')
        .select('id')
        .where('tenant_id', '=', this.tenantId)
        .where('slug', '=', candidate)
        .where('deleted_at', 'is', null);

      if (excludeId) {
        query = query.where('id', '!=', excludeId);
      }

      const existing = await query.executeTakeFirst();
      if (!existing) return candidate;
      candidate = `${base}-${suffix++}`;
    }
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

  private async assertTargetIds(
    targetType: CampaignTargetType,
    dto: CampaignTargetIdsInput,
    db?: DbOrTrx,
  ) {
    if (targetType === 'store') return;

    const entityType = toEntityTargetType(targetType);
    const targetIds = getTargetIdsForCampaignType(targetType, dto);

    if (!targetIds.length) {
      throw new BadRequestException(
        `At least one valid target is required for targetType "${targetType}"`,
      );
    }

    await this.assertEntityTargetIds(entityType, targetIds, db);
  }

  private async assertEntityTargetIds(
    entityType: EntityTargetType,
    ids: number[],
    db?: DbOrTrx,
  ) {
    switch (entityType) {
      case 'category':
        await this.ownership.assertCatalogIds('category', ids, db);
        break;
      case 'brand':
        await this.ownership.assertCatalogIds('brand', ids, db);
        break;
      case 'product':
        await this.ownership.assertCatalogIds('product', ids, db);
        break;
      case 'variant':
        await this.ownership.assertVariantIds(ids, db);
        break;
    }
  }

  private shouldSyncCampaignTargets(dto: UpdateCampaignDto): boolean {
    return (
      dto.targetType !== undefined ||
      dto.categoryIds !== undefined ||
      dto.brandIds !== undefined ||
      dto.productIds !== undefined ||
      dto.variantIds !== undefined
    );
  }

  private buildTargetSyncDto(
    targetType: CampaignTargetType,
    dto: UpdateCampaignDto,
    existing: CampaignResponseDto,
  ): CampaignTargetIdsInput {
    if (targetType === 'store') {
      return {};
    }

    const key = IDS_KEY_BY_CAMPAIGN_TARGET[targetType];
    const fromDto = dto[key];
    const fromExisting = existing[key];

    return {
      [key]: fromDto !== undefined ? fromDto : fromExisting,
    };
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
    dto: CampaignTargetIdsInput,
  ) {
    await this.clearTargets(db, campaignId);
    if (targetType === 'store') return;

    const entityType = toEntityTargetType(targetType);
    const targetIds = dedupePositiveIntIds(getTargetIdsForCampaignType(targetType, dto));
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

  async findAll(query: CampaignListQueryDto, pipeParsed?: ParsedQuery) {
    const context = resolveCampaignListQuery(query, 'admin', pipeParsed);
    const { rows, pagination } = await this.repository.search(context);

    const targetMap = await this.loadTargetsForCampaigns(rows.map((row) => row.id));
    const data = rows.map((row) =>
      this.mapToResponse(row, targetMap.get(row.id) ?? emptyCampaignTargetIds()),
    );

    return buildPaginatedResponse(data, pagination);
  }

  /** Public storefront — only currently active campaigns (not draft/archived/expired). */
  async findActiveForStorefront(
    query: CampaignListQueryDto,
    pipeParsed?: ParsedQuery,
  ) {
    const context = resolveCampaignListQuery(query, 'storefront', pipeParsed);
    const { rows, pagination } = await this.repository.searchStorefront(context);

    const activeRows = this.sortStorefrontRows(
      rows.filter((row) => getCampaignDisplayStatus(row) === 'active'),
    );
    const targetMap = await this.loadTargetsForCampaigns(activeRows.map((row) => row.id));
    const data = activeRows.map((row) =>
      this.mapToResponse(row, targetMap.get(row.id) ?? emptyCampaignTargetIds()),
    );

    return buildPaginatedResponse(data, pagination);
  }

  async findActiveBySlug(slug: string): Promise<CampaignResponseDto> {
    const row = await this.db
      .selectFrom('marketing_campaigns as mc')
      .selectAll('mc')
      .where('mc.tenant_id', '=', this.tenantId)
      .where('mc.slug', '=', slug)
      .where('mc.deleted_at', 'is', null)
      .where('mc.is_active', '=', true)
      .where('mc.type', '=', 'campaign')
      .executeTakeFirst();

    if (!row || getCampaignDisplayStatus(row) !== 'active') {
      throw new NotFoundException(`Campaign "${slug}" not found`);
    }

    const targetMap = await this.loadTargetsForCampaigns([row.id]);
    return this.mapToResponse(row, targetMap.get(row.id) ?? emptyCampaignTargetIds());
  }

  async findProductsForCampaignSlug(
    slug: string,
    query: ProductListQueryDto,
    pipeParsed?: ParsedQuery,
  ) {
    const campaign = await this.findActiveBySlug(slug);
    return this.productsService.findAllForCampaign(
      {
        targetType: normalizeCampaignTargetType(campaign.targetType),
        categoryIds: campaign.categoryIds,
        brandIds: campaign.brandIds,
        productIds: campaign.productIds,
        variantIds: campaign.variantIds,
      },
      query,
      pipeParsed,
    );
  }

  async findFacetsForCampaignSlug(
    slug: string,
    query: ProductListQueryDto,
    pipeParsed?: ParsedQuery,
  ) {
    const campaign = await this.findActiveBySlug(slug);
    return this.productsService.findFacetsForCampaign(
      {
        targetType: normalizeCampaignTargetType(campaign.targetType),
        categoryIds: campaign.categoryIds,
        brandIds: campaign.brandIds,
        productIds: campaign.productIds,
        variantIds: campaign.variantIds,
      },
      query,
      pipeParsed,
    );
  }

  async findActiveSlugsAffectedByProduct(params: {
    categoryId?: number | null;
    brandId?: number | null;
    productId?: number | null;
    variantIds?: number[];
  }): Promise<string[]> {
    const categoryId = params.categoryId ? Number(params.categoryId) : null;
    const brandId = params.brandId ? Number(params.brandId) : null;
    const productId = params.productId ? Number(params.productId) : null;
    const variantIds = dedupePositiveIntIds(params.variantIds ?? []);

    let query = this.db
      .selectFrom('marketing_campaigns as mc')
      .select(['mc.slug'])
      .where('mc.tenant_id', '=', this.tenantId)
      .where('mc.deleted_at', 'is', null)
      .where('mc.is_active', '=', true)
      .where('mc.type', '=', 'campaign');

    query = query.where((eb) => {
      const parts = [eb('mc.target_type', '=', 'store')];

      if (categoryId) {
        parts.push(
          eb.exists(
            eb
              .selectFrom('campaign_targets as ct')
              .select('ct.id')
              .whereRef('ct.campaign_id', '=', 'mc.id')
              .where('ct.tenant_id', '=', this.tenantId)
              .where('ct.target_type', '=', 'category')
              .where('ct.target_id', '=', categoryId),
          ),
        );
      }

      if (brandId) {
        parts.push(
          eb.exists(
            eb
              .selectFrom('campaign_targets as ct')
              .select('ct.id')
              .whereRef('ct.campaign_id', '=', 'mc.id')
              .where('ct.tenant_id', '=', this.tenantId)
              .where('ct.target_type', '=', 'brand')
              .where('ct.target_id', '=', brandId),
          ),
        );
      }

      if (productId) {
        parts.push(
          eb.exists(
            eb
              .selectFrom('campaign_targets as ct')
              .select('ct.id')
              .whereRef('ct.campaign_id', '=', 'mc.id')
              .where('ct.tenant_id', '=', this.tenantId)
              .where('ct.target_type', '=', 'product')
              .where('ct.target_id', '=', productId),
          ),
        );
      }

      if (variantIds.length) {
        parts.push(
          eb.exists(
            eb
              .selectFrom('campaign_targets as ct')
              .select('ct.id')
              .whereRef('ct.campaign_id', '=', 'mc.id')
              .where('ct.tenant_id', '=', this.tenantId)
              .where('ct.target_type', '=', 'variant')
              .where('ct.target_id', 'in', variantIds),
          ),
        );
      }

      return eb.or(parts);
    });

    const rows = await query.execute();
    return rows
      .map((row) => String(row.slug ?? '').trim())
      .filter(Boolean);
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
    const targetType = normalizeCampaignTargetType(dto.targetType);
    await this.assertTargetIds(targetType, dto);
    assertPositiveDiscount(
      dto.discountType,
      dto.discountValue,
      dto.isActive !== false,
    );

    try {
      const slug = await this.resolveUniqueSlug(dto.title, dto.slug);
      const campaign = await runDbOperation(
        () =>
          this.db.transaction().execute(async (trx) => {
            const created = await trx
              .insertInto('marketing_campaigns')
              .values({
                tenant_id: this.tenantId,
                title: dto.title,
                slug,
                description: dto.description || null,
                image_url: dto.imageUrl || null,
                priority: dto.priority ?? 0,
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
                deleted_at: null,
              })
              .returningAll()
              .executeTakeFirstOrThrow();

            await this.syncTargets(trx, created.id, targetType, dto);
            return created;
          }),
        { entity: 'campaign' },
      );

      logLifecycleAction(this.logger, 'campaign', 'create', campaign.id, this.tenantId);
      const created = await this.findById(campaign.id);
      await this.invalidateCampaignHtmlPages(created);
      return created;
    } catch (error) {
      logTransactionFailure(this.logger, 'campaign', 'create', error);
      throw error;
    }
  }

  async update(id: number, dto: UpdateCampaignDto): Promise<CampaignResponseDto> {
    const existingRow = await this.db
      .selectFrom('marketing_campaigns')
      .selectAll()
      .where('id', '=', id)
      .where('tenant_id', '=', this.tenantId)
      .executeTakeFirst();

    if (!existingRow) {
      throw new NotFoundException(`Campaign with ID ${id} not found`);
    }
    assertNotArchived(existingRow, 'updated', 'campaigns');

    const existing = await this.findById(id);
    const targetType = dto.targetType
      ? normalizeCampaignTargetType(dto.targetType)
      : normalizeCampaignTargetType(existing.targetType);
    const shouldSyncTargets = this.shouldSyncCampaignTargets(dto);
    const targetSyncDto = shouldSyncTargets
      ? this.buildTargetSyncDto(targetType, dto, existing)
      : null;

    if (shouldSyncTargets) {
      await this.assertTargetIds(targetType, targetSyncDto ?? {});
    }

    const nextDiscountType = dto.discountType ?? existing.discountType;
    const nextDiscountValue =
      dto.discountValue !== undefined ? dto.discountValue : Number(existing.discountValue);
    const nextIsActive = dto.isActive !== undefined ? dto.isActive : existing.isActive;
    assertPositiveDiscount(nextDiscountType, nextDiscountValue, nextIsActive !== false);

    try {
      const slug =
        dto.slug !== undefined || dto.title !== undefined
          ? await this.resolveUniqueSlug(
              dto.title ?? existing.title,
              dto.slug ?? existing.slug,
              id,
            )
          : existing.slug;

      await runDbOperation(
        () =>
          this.db.transaction().execute(async (trx) => {
            if (shouldSyncTargets) {
              await this.assertTargetIds(targetType, targetSyncDto ?? {}, trx);
            }

            const updated = await trx
              .updateTable('marketing_campaigns')
              .set({
                title: dto.title,
                slug: dto.slug !== undefined || dto.title !== undefined ? slug : undefined,
                description: dto.description,
                image_url: dto.imageUrl !== undefined ? dto.imageUrl : undefined,
                priority: dto.priority !== undefined ? dto.priority : undefined,
                discount_type: dto.discountType,
                discount_value:
                  dto.discountValue !== undefined
                    ? String(dto.discountValue)
                    : undefined,
                min_order_amount:
                  dto.minOrderAmount !== undefined
                    ? String(dto.minOrderAmount)
                    : undefined,
                max_discount_amount:
                  dto.maxDiscountAmount !== undefined
                    ? dto.maxDiscountAmount === null
                      ? null
                      : String(dto.maxDiscountAmount)
                    : undefined,
                valid_from: dto.validFrom,
                valid_until: dto.validUntil,
                is_active: dto.isActive,
                target_type: dto.targetType !== undefined ? targetType : undefined,
              })
              .where('id', '=', id)
              .where('tenant_id', '=', this.tenantId)
              .returningAll()
              .executeTakeFirst();

            if (!updated) {
              throw new NotFoundException(`Campaign with ID ${id} not found`);
            }

            if (shouldSyncTargets) {
              await this.syncTargets(trx, id, targetType, targetSyncDto ?? {});
            }
          }),
        { entity: 'campaign' },
      );

      logLifecycleAction(this.logger, 'campaign', 'update', id, this.tenantId);
      const updated = await this.findById(id);
      await this.invalidateCampaignHtmlPages(updated, {
        previousSlug: existing.slug !== updated.slug ? existing.slug : undefined,
      });
      return updated;
    } catch (error) {
      logTransactionFailure(this.logger, 'campaign', 'update', error);
      throw error;
    }
  }

  async archive(id: number): Promise<CampaignResponseDto> {
    const existing = await this.findById(id);

    const row = await applyNotDeleted(
      this.db
        .updateTable('marketing_campaigns')
        .set({ deleted_at: new Date(), is_active: false })
        .where('id', '=', id)
        .where('tenant_id', '=', this.tenantId),
    )
      .returning('id')
      .executeTakeFirst();

    if (!row) {
      throw new NotFoundException(`Campaign with ID ${id} not found`);
    }

    logLifecycleAction(this.logger, 'campaign', 'archive', id, this.tenantId);
    await this.invalidateCampaignHtmlPages(existing);
    return this.findById(id);
  }

  /** @deprecated Use archive() — DELETE endpoint archives instead of hard-deleting. */
  async delete(id: number): Promise<CampaignResponseDto> {
    return this.archive(id);
  }

  async restore(id: number): Promise<CampaignResponseDto> {
    const existing = await this.db
      .selectFrom('marketing_campaigns')
      .select(['id', 'deleted_at'])
      .where('id', '=', id)
      .where('tenant_id', '=', this.tenantId)
      .executeTakeFirst();

    if (!existing) {
      throw new NotFoundException(`Campaign with ID ${id} not found`);
    }
    assertRestorable(existing, 'campaigns');

    try {
      await runDbOperation(
        () =>
          this.db
            .updateTable('marketing_campaigns')
            .set({ deleted_at: null, is_active: true })
            .where('id', '=', id)
            .where('tenant_id', '=', this.tenantId)
            .execute(),
        { entity: 'campaign', restore: true },
      );

      logLifecycleAction(this.logger, 'campaign', 'restore', id, this.tenantId);
      const restored = await this.findById(id);
      await this.invalidateCampaignHtmlPages(restored);
      return restored;
    } catch (error) {
      logTransactionFailure(this.logger, 'campaign', 'restore', error);
      throw error;
    }
  }

  /** Best automatic campaign discount for checkout — promos compared separately in orders service. */
  async computeBestCheckoutDiscount(
    lineItems: CampaignCheckoutLineItem[],
    subtotal: number,
    db: DbOrTrx = this.db,
  ): Promise<CampaignCheckoutDiscount> {
    if (!isTenantFeatureEnabled('campaigns')) {
      return {
        discountAmount: 0,
        campaignId: null,
        campaignTitle: null,
        campaignCode: null,
      };
    }

    const now = new Date();
    const rows = await db
      .selectFrom('marketing_campaigns')
      .selectAll()
      .where('tenant_id', '=', this.tenantId)
      .where('deleted_at', 'is', null)
      .where('is_active', '=', true)
      .where('type', '=', 'campaign')
      .where((eb) => eb.or([eb('valid_from', 'is', null), eb('valid_from', '<=', now)]))
      .where((eb) => eb.or([eb('valid_until', 'is', null), eb('valid_until', '>=', now)]))
      .execute();

    const activeRows = rows.filter((row) => getCampaignDisplayStatus(row) === 'active');
    const targetMap = await this.loadTargetsForCampaigns(activeRows.map((row) => row.id));

    let best: CampaignCheckoutDiscount = {
      discountAmount: 0,
      campaignId: null,
      campaignTitle: null,
      campaignCode: null,
    };

    for (const row of activeRows) {
      const targets = targetMap.get(row.id) ?? emptyCampaignTargetIds();
      const targetType = normalizeCampaignTargetType(row.target_type);
      const eligibleSubtotal = this.sumEligibleCampaignSubtotal(lineItems, targetType, targets);
      if (eligibleSubtotal <= 0) continue;

      const { discountAmount } = computeDiscountAmount(
        eligibleSubtotal,
        row.discount_type,
        Number(row.discount_value),
        {
          minOrderAmount: Number(row.min_order_amount ?? 0),
          maxDiscountAmount:
            row.max_discount_amount != null ? Number(row.max_discount_amount) : null,
        },
      );

      if (discountAmount > best.discountAmount) {
        best = {
          discountAmount,
          campaignId: row.id,
          campaignTitle: row.title,
          campaignCode: row.code ?? null,
        };
      }
    }

    if (best.discountAmount > subtotal) {
      best.discountAmount = roundMoney(subtotal);
    }

    return best;
  }

  private sumEligibleCampaignSubtotal(
    lineItems: CampaignCheckoutLineItem[],
    targetType: CampaignTargetType,
    targets: CampaignTargetIds,
  ): number {
    let sum = 0;

    for (const item of lineItems) {
      const lineTotal = item.unitPrice * item.quantity;
      if (targetType === 'store') {
        sum += lineTotal;
        continue;
      }
      if (
        targetType === 'categories'
        && item.categoryId
        && targets.categoryIds.includes(item.categoryId)
      ) {
        sum += lineTotal;
        continue;
      }
      if (
        targetType === 'brands'
        && item.brandId
        && targets.brandIds.includes(item.brandId)
      ) {
        sum += lineTotal;
        continue;
      }
      if (targetType === 'products' && targets.productIds.includes(item.productId)) {
        sum += lineTotal;
        continue;
      }
      if (targetType === 'variants' && targets.variantIds.includes(item.variantId)) {
        sum += lineTotal;
      }
    }

    return roundMoney(sum);
  }
}
