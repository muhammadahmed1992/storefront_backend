import {
  Injectable,
  Inject,
  ForbiddenException,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import { Kysely } from 'kysely';
import { DATABASE_CONNECTION } from '@DataAccess/database.constants';
import { DB } from '@DataAccess/database.types';
import { tenantLocalStorage } from '@DataAccess/tenant-context/tenant-context';
import { TenantDomainCacheService } from '@DataAccess/tenant-context/tenant-domain-cache.service';
import { isTenantFeatureEnabled } from '@Common/utils/tenant-features.util';
import {
  DEFAULT_CURRENCY_CODE,
  normalizeCurrencyCode,
} from '@Common/constants/currency.constants';
import {
  TenantSettingsResponseDto,
  UpdateTenantSettingsDto,
} from './dto/tenant-settings.dto';
import { HtmlCacheInvalidationService } from '@Modules/storefront-html/services/html-cache-invalidation.service';
import { invalidateTenantStorefrontHtmlCache } from '@Common/utils/invalidate-tenant-storefront-html-cache.util';

const CURRENCY_FEATURE_SLUG = 'currency_configuration';

@Injectable()
export class AdminSettingsService {
  constructor(
    @Inject(DATABASE_CONNECTION) private readonly db: Kysely<DB>,
    private readonly tenantDomainCache: TenantDomainCacheService,
    @Optional()
    private readonly htmlCacheInvalidation?: HtmlCacheInvalidationService,
  ) {}

  async getSettings(tenantId: number): Promise<TenantSettingsResponseDto> {
    const row = await this.db
      .selectFrom('tenants')
      .select(['currency_code'])
      .where('id', '=', tenantId)
      .executeTakeFirst();

    if (!row) {
      throw new NotFoundException(`Tenant with ID ${tenantId} not found`);
    }

    return {
      currencyCode: normalizeCurrencyCode(row.currency_code),
      currencyEditable: isTenantFeatureEnabled(CURRENCY_FEATURE_SLUG),
    };
  }

  async updateSettings(
    tenantId: number,
    dto: UpdateTenantSettingsDto,
  ): Promise<TenantSettingsResponseDto> {
    if (!isTenantFeatureEnabled(CURRENCY_FEATURE_SLUG)) {
      throw new ForbiddenException(
        'Currency configuration is not enabled for this tenant.',
      );
    }

    const normalized = normalizeCurrencyCode(dto.currencyCode);

    const tenant = await this.db
      .updateTable('tenants')
      .set({ currency_code: normalized })
      .where('id', '=', tenantId)
      .returning(['domain_identifier', 'currency_code'])
      .executeTakeFirst();

    if (!tenant) {
      throw new NotFoundException(`Tenant with ID ${tenantId} not found`);
    }

    this.tenantDomainCache.invalidate(tenant.domain_identifier);
    invalidateTenantStorefrontHtmlCache(this.htmlCacheInvalidation, tenantId);

    return {
      currencyCode: normalizeCurrencyCode(tenant.currency_code ?? DEFAULT_CURRENCY_CODE),
      currencyEditable: true,
    };
  }

  /** Public storefront settings — currency only. */
  async getStorefrontSettings(tenantId: number): Promise<{ currencyCode: string }> {
    const store = tenantLocalStorage.getStore();
    if (store?.id === tenantId && store.currencyCode) {
      return { currencyCode: normalizeCurrencyCode(store.currencyCode) };
    }

    const row = await this.db
      .selectFrom('tenants')
      .select(['currency_code'])
      .where('id', '=', tenantId)
      .executeTakeFirst();

    if (!row) {
      return { currencyCode: DEFAULT_CURRENCY_CODE };
    }

    return { currencyCode: normalizeCurrencyCode(row.currency_code) };
  }
}
