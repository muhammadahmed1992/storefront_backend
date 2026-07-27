import { Injectable, Inject, OnModuleInit, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Kysely } from 'kysely';
import { DATABASE_CONNECTION } from '../database.constants';
import { DB } from '../database.types';
import { CachedTenantContext } from './cached-tenant.context';
import {
  applyOperationalTenantFilter,
  isTenantOperational,
} from '@Common/utils/tenant-lifecycle';
import { normalizeCurrencyCode, DEFAULT_CURRENCY_CODE } from '@Common/constants/currency.constants';

interface CacheEntry {
  tenant: CachedTenantContext;
  expiresAt: number;
}

@Injectable()
export class TenantDomainCacheService implements OnModuleInit {
  private readonly logger = new Logger(TenantDomainCacheService.name);
  private readonly byDomain = new Map<string, CacheEntry>();
  private readonly domainByTenantId = new Map<number, string>();
  private ttlMs: number;

  constructor(
    @Inject(DATABASE_CONNECTION) private readonly db: Kysely<DB>,
    private readonly configService: ConfigService,
  ) {
    this.ttlMs = this.configService.get<number>('TENANT_DOMAIN_CACHE_TTL_MS', 60_000);
  }

  async onModuleInit() {
    await this.preloadActiveTenants();
  }

  /** Warm cache for operational tenants at startup (CORS fast-path). */
  async preloadActiveTenants(): Promise<void> {
    let query = this.db
      .selectFrom('tenants')
      .select(['id', 'name', 'domain_identifier', 'storage_key', 'is_active', 'deleted_at', 'currency_code']);

    query = applyOperationalTenantFilter(query);

    const rows = await query.execute();

    await Promise.all(rows.map((row) => this.loadAndCache(row.domain_identifier)));
    this.logger.log(`Preloaded ${rows.length} operational tenant domain(s) into cache`);
  }

  /**
   * Resolve tenant by domain identifier. Returns null when unknown, suspended, or archived.
   * Uses per-entry TTL; loads a single tenant from DB on cache miss.
   */
  async resolve(domainIdentifier: string): Promise<CachedTenantContext | null> {
    const key = domainIdentifier.toLowerCase();
    const hit = this.getValidEntry(key);
    if (hit) {
      return hit.tenant.isActive ? hit.tenant : null;
    }
    return this.loadAndCache(key);
  }

  /** Synchronous check for CORS hot-path (no DB). */
  isActiveDomain(hostname: string): boolean {
    const entry = this.getValidEntry(hostname.toLowerCase());
    return !!entry?.tenant.isActive;
  }

  /** Drop a single domain entry — next resolve reloads from DB. */
  invalidate(domainIdentifier: string): void {
    const key = domainIdentifier.toLowerCase();
    const entry = this.byDomain.get(key);
    if (entry) {
      this.domainByTenantId.delete(entry.tenant.id);
    }
    this.byDomain.delete(key);
  }

  /** Drop cache entry for a tenant id (e.g. after feature flag changes). */
  invalidateByTenantId(tenantId: number): void {
    const domain = this.domainByTenantId.get(tenantId);
    if (domain) {
      this.invalidate(domain);
    }
  }

  private getValidEntry(key: string): CacheEntry | undefined {
    const entry = this.byDomain.get(key);
    if (!entry) return undefined;
    if (entry.expiresAt <= Date.now()) {
      this.byDomain.delete(key);
      this.domainByTenantId.delete(entry.tenant.id);
      return undefined;
    }
    return entry;
  }

  private async loadAndCache(domainIdentifier: string): Promise<CachedTenantContext | null> {
    const key = domainIdentifier.toLowerCase();

    const tenant = await this.db
      .selectFrom('tenants')
      .select(['id', 'name', 'domain_identifier', 'storage_key', 'is_active', 'deleted_at', 'currency_code'])
      .where('domain_identifier', '=', key)
      .executeTakeFirst();

    if (!tenant) {
      this.invalidate(key);
      return null;
    }

    const operational = isTenantOperational(tenant.is_active, tenant.deleted_at);

    const featureRows = operational
      ? await this.db
          .selectFrom('tenant_features')
          .innerJoin('platform_features', 'platform_features.id', 'tenant_features.feature_id')
          .select('platform_features.slug')
          .where('tenant_features.tenant_id', '=', tenant.id)
          .where('tenant_features.is_enabled', '=', true)
          .where('platform_features.is_active', '=', true)
          .execute()
      : [];

    const cached: CachedTenantContext = {
      id: tenant.id,
      name: tenant.name,
      domainIdentifier: tenant.domain_identifier,
      storageKey: tenant.storage_key,
      isActive: operational,
      currencyCode: normalizeCurrencyCode(
        (tenant as { currency_code?: string }).currency_code ?? DEFAULT_CURRENCY_CODE,
      ),
      enabledFeatureSlugs: featureRows.map((f) => f.slug),
    };

    this.byDomain.set(key, {
      tenant: cached,
      expiresAt: Date.now() + this.ttlMs,
    });
    this.domainByTenantId.set(cached.id, key);

    return operational ? cached : null;
  }
}
