import {
  Injectable,
  Inject,
  NotFoundException,
  ConflictException,
  BadRequestException,
  Optional,
} from '@nestjs/common';
import { Kysely } from 'kysely';
import { DATABASE_CONNECTION } from '@DataAccess/database.constants';
import { DB } from '@DataAccess/database.types';
import * as bcrypt from 'bcrypt';
import {
  CreateTenantDto,
  UpdateTenantDto,
  TenantResponseDto,
} from './dto/tenant.dto';
import {
  CreateFeatureDto,
  UpdateFeatureDto,
  FeatureResponseDto,
  UpdateTenantFeaturesDto,
} from './dto/feature.dto';
import { RolesLookupService } from '@Common/services/roles-lookup.service';
import { ROLE_TENANT_ADMIN } from '@Common/constants/roles.constants';
import { TenantDomainCacheService } from '@DataAccess/tenant-context/tenant-domain-cache.service';
import {
  applyTenantLifecycleFilter,
  getTenantLifecycleStatus,
  parseTenantLifecycleFilter,
} from '@Common/utils/tenant-lifecycle';
import { TenantListQueryDto, TENANT_SORT_FIELDS } from './dto/tenant.dto';
import { normalizePagination, buildPaginationMeta } from '@Common/query/pagination.util';
import { resolveSort } from '@Common/query/sorting.util';
import { applySearchFilter } from '@Common/query/search.util';
import { buildPaginatedResponse } from '@Common/query/query-response.util';
import { HtmlCacheInvalidationService } from '@Modules/storefront-html/services/html-cache-invalidation.service';
import { invalidateTenantStorefrontHtmlCache } from '@Common/utils/invalidate-tenant-storefront-html-cache.util';

type TenantRow = {
  id: number;
  name: string;
  storage_key: string;
  domain_identifier: string;
  is_active: boolean | null;
  deleted_at: Date | null;
  created_at: Date | null;
};

const TENANT_SELECT = [
  'id',
  'name',
  'storage_key',
  'domain_identifier',
  'is_active',
  'deleted_at',
  'created_at',
] as const;

@Injectable()
export class AdminService {
  constructor(
    @Inject(DATABASE_CONNECTION) private readonly db: Kysely<DB>,
    private readonly rolesLookup: RolesLookupService,
    private readonly tenantDomainCache: TenantDomainCacheService,
    @Optional()
    private readonly htmlCacheInvalidation?: HtmlCacheInvalidationService,
  ) {}

  // ==================== TENANT MANAGEMENT ====================

  async getAllTenants(query: TenantListQueryDto) {
    const status = parseTenantLifecycleFilter(query.status);
    const { page, limit, offset } = normalizePagination(query.page, query.pageSize);
    const sort = resolveSort(
      query.sortBy,
      query.sortDir,
      TENANT_SORT_FIELDS,
      'created_at',
      'desc',
    );

    let base = this.db.selectFrom('tenants');

    base = applyTenantLifecycleFilter(base, status);

    base = applySearchFilter(base, query.search, (q, pattern) =>
      q.where((eb) =>
        eb.or([
          eb('name', 'ilike', pattern),
          eb('domain_identifier', 'ilike', pattern),
          eb('storage_key', 'ilike', pattern),
        ]),
      ),
    );

    const countRow = await base
      .select((eb) => eb.fn.count<number>('id').as('total'))
      .executeTakeFirst();
    const total = Number(countRow?.total ?? 0);

    const rows = await base
      .select(TENANT_SELECT)
      .orderBy(sort.field as 'created_at', sort.order)
      .limit(limit)
      .offset(offset)
      .execute();

    const data = rows.map((row) => this.toTenantResponse(row));
    return buildPaginatedResponse(data, buildPaginationMeta(page, limit, total));
  }

  async getTenantById(id: number): Promise<TenantResponseDto> {
    const tenant = await this.db
      .selectFrom('tenants')
      .select(TENANT_SELECT)
      .where('id', '=', id)
      .executeTakeFirst();

    if (!tenant) {
      throw new NotFoundException(`Tenant with ID ${id} not found`);
    }

    return this.toTenantResponse(tenant);
  }

  async createTenant(dto: CreateTenantDto): Promise<TenantResponseDto> {
    const existing = await this.db
      .selectFrom('tenants')
      .select('id')
      .where((eb) =>
        eb.or([
          eb('storage_key', '=', dto.storage_key),
          eb('domain_identifier', '=', dto.domain_identifier),
        ]),
      )
      .executeTakeFirst();

    if (existing) {
      throw new ConflictException('Tenant with this storage key or domain already exists');
    }

    const tenant = await this.db
      .insertInto('tenants')
      .values({
        name: dto.name,
        storage_key: dto.storage_key,
        domain_identifier: dto.domain_identifier,
        is_active: true,
        deleted_at: null,
      })
      .returning(TENANT_SELECT)
      .executeTakeFirstOrThrow();

    const passwordHash = await bcrypt.hash(dto.admin_password, 10);
    await this.db
      .insertInto('users')
      .values({
        tenant_id: tenant.id,
        email: dto.admin_email.toLowerCase().trim(),
        password_hash: passwordHash,
        first_name: 'Admin',
        last_name: 'User',
        role_id: this.rolesLookup.requireIdByName(ROLE_TENANT_ADMIN),
        is_active: true,
      })
      .execute();

    const features = await this.db
      .selectFrom('platform_features')
      .select('id')
      .where('is_active', '=', true)
      .execute();

    if (features.length > 0) {
      await this.db
        .insertInto('tenant_features')
        .values(
          features.map((f) => ({
            tenant_id: tenant.id,
            feature_id: f.id,
            is_enabled: true,
          })),
        )
        .execute();
    }

    await this.tenantDomainCache.resolve(tenant.domain_identifier);

    return this.toTenantResponse(tenant);
  }

  async updateTenant(id: number, dto: UpdateTenantDto): Promise<TenantResponseDto> {
    const existing = await this.getTenantById(id);

    if (existing.status === 'deleted') {
      throw new BadRequestException(
        'Archived tenants must be restored before they can be edited.',
      );
    }

    if (dto.domain_identifier && dto.domain_identifier !== existing.domain_identifier) {
      const domainExists = await this.db
        .selectFrom('tenants')
        .select('id')
        .where('domain_identifier', '=', dto.domain_identifier)
        .where('id', '!=', id)
        .executeTakeFirst();

      if (domainExists) {
        throw new ConflictException('Domain already in use by another tenant');
      }
    }

    const updated = await this.db
      .updateTable('tenants')
      .set(dto)
      .where('id', '=', id)
      .returning(TENANT_SELECT)
      .executeTakeFirstOrThrow();

    this.tenantDomainCache.invalidate(existing.domain_identifier);
    if (dto.domain_identifier && dto.domain_identifier !== existing.domain_identifier) {
      this.tenantDomainCache.invalidate(dto.domain_identifier);
    } else if (dto.is_active !== undefined) {
      await this.tenantDomainCache.resolve(updated.domain_identifier);
    }

    return this.toTenantResponse(updated);
  }

  async deleteTenant(id: number): Promise<void> {
    const existing = await this.getTenantById(id);

    if (existing.status === 'deleted') {
      throw new ConflictException('Tenant is already archived');
    }

    await this.db
      .updateTable('tenants')
      .set({
        is_active: false,
        deleted_at: new Date(),
      })
      .where('id', '=', id)
      .execute();

    this.tenantDomainCache.invalidate(existing.domain_identifier);
  }

  async restoreTenant(id: number): Promise<TenantResponseDto> {
    const existing = await this.getTenantById(id);

    if (existing.status !== 'deleted') {
      throw new BadRequestException('Only archived tenants can be restored');
    }

    const restored = await this.db
      .updateTable('tenants')
      .set({
        deleted_at: null,
        is_active: true,
      })
      .where('id', '=', id)
      .returning(TENANT_SELECT)
      .executeTakeFirstOrThrow();

    await this.tenantDomainCache.resolve(restored.domain_identifier);

    return this.toTenantResponse(restored);
  }

  // ==================== PLATFORM FEATURES MANAGEMENT ====================

  async getAllFeatures(): Promise<FeatureResponseDto[]> {
    return await this.db
      .selectFrom('platform_features')
      .select(['id', 'slug', 'name', 'description', 'is_active', 'created_at'])
      .orderBy('name', 'asc')
      .execute();
  }

  async getFeatureById(id: number): Promise<FeatureResponseDto> {
    const feature = await this.db
      .selectFrom('platform_features')
      .select(['id', 'slug', 'name', 'description', 'is_active', 'created_at'])
      .where('id', '=', id)
      .executeTakeFirst();

    if (!feature) {
      throw new NotFoundException(`Feature with ID ${id} not found`);
    }

    return feature;
  }

  async createFeature(dto: CreateFeatureDto): Promise<FeatureResponseDto> {
    const existing = await this.db
      .selectFrom('platform_features')
      .select('id')
      .where('slug', '=', dto.slug)
      .executeTakeFirst();

    if (existing) {
      throw new ConflictException('Feature with this slug already exists');
    }

    const feature = await this.db
      .insertInto('platform_features')
      .values({
        slug: dto.slug,
        name: dto.name,
        description: dto.description || null,
        is_active: true,
      })
      .returning(['id', 'slug', 'name', 'description', 'is_active', 'created_at'])
      .executeTakeFirstOrThrow();

    return feature;
  }

  async updateFeature(id: number, dto: UpdateFeatureDto): Promise<FeatureResponseDto> {
    await this.getFeatureById(id);

    const updated = await this.db
      .updateTable('platform_features')
      .set(dto)
      .where('id', '=', id)
      .returning(['id', 'slug', 'name', 'description', 'is_active', 'created_at'])
      .executeTakeFirstOrThrow();

    return updated;
  }

  async deleteFeature(id: number): Promise<void> {
    const result = await this.db
      .deleteFrom('platform_features')
      .where('id', '=', id)
      .executeTakeFirst();

    if (result.numDeletedRows === 0n) {
      throw new NotFoundException(`Feature with ID ${id} not found`);
    }
  }

  // ==================== TENANT FEATURES MANAGEMENT ====================

  async getTenantFeatures(tenantId: number) {
    await this.getTenantById(tenantId);

    const rows = await this.db
      .selectFrom('platform_features')
      .leftJoin('tenant_features', (join) =>
        join
          .onRef('tenant_features.feature_id', '=', 'platform_features.id')
          .on('tenant_features.tenant_id', '=', tenantId),
      )
      .select([
        'platform_features.id',
        'platform_features.slug',
        'platform_features.name',
        'platform_features.description',
        'tenant_features.is_enabled',
      ])
      .where('platform_features.is_active', '=', true)
      .orderBy('platform_features.name', 'asc')
      .execute();

    return rows.map((row) => ({
      id: row.id,
      slug: row.slug,
      name: row.name,
      description: row.description,
      is_enabled: row.is_enabled ?? false,
    }));
  }

  async updateTenantFeatures(tenantId: number, dto: UpdateTenantFeaturesDto) {
    const tenant = await this.getTenantById(tenantId);

    if (tenant.status === 'deleted') {
      throw new BadRequestException(
        'Archived tenants must be restored before features can be changed.',
      );
    }

    for (const feature of dto.features) {
      const existing = await this.db
        .selectFrom('tenant_features')
        .select('id')
        .where('tenant_id', '=', tenantId)
        .where('feature_id', '=', feature.feature_id)
        .executeTakeFirst();

      if (existing) {
        await this.db
          .updateTable('tenant_features')
          .set({ is_enabled: feature.is_enabled })
          .where('tenant_id', '=', tenantId)
          .where('feature_id', '=', feature.feature_id)
          .execute();
      } else {
        await this.db
          .insertInto('tenant_features')
          .values({
            tenant_id: tenantId,
            feature_id: feature.feature_id,
            is_enabled: feature.is_enabled,
          })
          .execute();
      }
    }

    this.tenantDomainCache.invalidateByTenantId(tenantId);
    invalidateTenantStorefrontHtmlCache(this.htmlCacheInvalidation, tenantId);

    return this.getTenantFeatures(tenantId);
  }

  private toTenantResponse(row: TenantRow): TenantResponseDto {
    return {
      ...row,
      status: getTenantLifecycleStatus(row.is_active, row.deleted_at),
    };
  }
}
