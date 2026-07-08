import { Injectable, Inject, NotFoundException, ConflictException } from '@nestjs/common';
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

@Injectable()
export class AdminService {
  constructor(
    @Inject(DATABASE_CONNECTION) private readonly db: Kysely<DB>,
    private readonly rolesLookup: RolesLookupService,
    private readonly tenantDomainCache: TenantDomainCacheService,
  ) {}

  // ==================== TENANT MANAGEMENT ====================

  async getAllTenants(): Promise<TenantResponseDto[]> {
    return await this.db
      .selectFrom('tenants')
      .select(['id', 'name', 'storage_key', 'domain_identifier', 'is_active', 'created_at'])
      .orderBy('created_at', 'desc')
      .execute();
  }

  async getTenantById(id: number): Promise<TenantResponseDto> {
    const tenant = await this.db
      .selectFrom('tenants')
      .select(['id', 'name', 'storage_key', 'domain_identifier', 'is_active', 'created_at'])
      .where('id', '=', id)
      .executeTakeFirst();

    if (!tenant) {
      throw new NotFoundException(`Tenant with ID ${id} not found`);
    }

    return tenant;
  }

  async createTenant(dto: CreateTenantDto): Promise<TenantResponseDto> {
    // Check if storage_key or domain_identifier already exists
    const existing = await this.db
      .selectFrom('tenants')
      .select('id')
      .where((eb) =>
        eb.or([
          eb('storage_key', '=', dto.storage_key),
          eb('domain_identifier', '=', dto.domain_identifier),
        ])
      )
      .executeTakeFirst();

    if (existing) {
      throw new ConflictException('Tenant with this storage key or domain already exists');
    }

    // Create tenant
    const tenant = await this.db
      .insertInto('tenants')
      .values({
        name: dto.name,
        storage_key: dto.storage_key,
        domain_identifier: dto.domain_identifier,
        is_active: true,
      })
      .returning(['id', 'name', 'storage_key', 'domain_identifier', 'is_active', 'created_at'])
      .executeTakeFirstOrThrow();

    // Create tenant admin user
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

    // Enable all platform features for new tenant by default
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
          }))
        )
        .execute();
    }

    await this.tenantDomainCache.resolve(tenant.domain_identifier);

    return tenant;
  }

  async updateTenant(id: number, dto: UpdateTenantDto): Promise<TenantResponseDto> {
    // Check if tenant exists
    const existing = await this.getTenantById(id);

    // Check domain uniqueness if updating domain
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
      .returning(['id', 'name', 'storage_key', 'domain_identifier', 'is_active', 'created_at'])
      .executeTakeFirstOrThrow();

    this.tenantDomainCache.invalidate(existing.domain_identifier);
    if (dto.domain_identifier && dto.domain_identifier !== existing.domain_identifier) {
      this.tenantDomainCache.invalidate(dto.domain_identifier);
    }

    return updated;
  }

  async deleteTenant(id: number): Promise<void> {
    const existing = await this.getTenantById(id);

    const result = await this.db
      .deleteFrom('tenants')
      .where('id', '=', id)
      .executeTakeFirst();

    if (result.numDeletedRows === 0n) {
      throw new NotFoundException(`Tenant with ID ${id} not found`);
    }

    this.tenantDomainCache.invalidate(existing.domain_identifier);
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
    // Check if slug already exists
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
    // Check if feature exists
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
    // Verify tenant exists
    await this.getTenantById(tenantId);

    return await this.db
      .selectFrom('tenant_features')
      .innerJoin('platform_features', 'platform_features.id', 'tenant_features.feature_id')
      .select([
        'platform_features.id',
        'platform_features.slug',
        'platform_features.name',
        'platform_features.description',
        'tenant_features.is_enabled',
      ])
      .where('tenant_features.tenant_id', '=', tenantId)
      .where('platform_features.is_active', '=', true)
      .orderBy('platform_features.name', 'asc')
      .execute();
  }

  async updateTenantFeatures(tenantId: number, dto: UpdateTenantFeaturesDto) {
    // Verify tenant exists
    await this.getTenantById(tenantId);

    console.log('[DEBUG] updateTenantFeatures - tenantId:', tenantId);
    console.log('[DEBUG] updateTenantFeatures - features to update:', JSON.stringify(dto.features, null, 2));

    // Update each feature
    for (const feature of dto.features) {
      // Check if tenant_feature record exists
      const existing = await this.db
        .selectFrom('tenant_features')
        .select('id')
        .where('tenant_id', '=', tenantId)
        .where('feature_id', '=', feature.feature_id)
        .executeTakeFirst();

      console.log(`[DEBUG] Feature ${feature.feature_id} - existing:`, existing ? 'YES' : 'NO', '- updating to enabled:', feature.is_enabled);

      if (existing) {
        // Update existing
        await this.db
          .updateTable('tenant_features')
          .set({ is_enabled: feature.is_enabled })
          .where('tenant_id', '=', tenantId)
          .where('feature_id', '=', feature.feature_id)
          .execute();
      } else {
        // Insert new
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

    // Verify database state after update
    const updatedFeatures = await this.db
      .selectFrom('tenant_features')
      .innerJoin('platform_features', 'platform_features.id', 'tenant_features.feature_id')
      .select([
        'tenant_features.tenant_id',
        'platform_features.slug as feature_slug',
        'tenant_features.is_enabled as enabled',
      ])
      .where('tenant_features.tenant_id', '=', tenantId)
      .execute();
    
    console.log('[DEBUG] Database state after update:');
    updatedFeatures.forEach(f => {
      console.log(`  tenant_id: ${f.tenant_id}, feature_slug: ${f.feature_slug}, enabled: ${f.enabled}`);
    });

    this.tenantDomainCache.invalidateByTenantId(tenantId);

    return this.getTenantFeatures(tenantId);
  }
}
