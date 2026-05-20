import { Injectable, NestMiddleware, NotFoundException, Inject, Logger } from '@nestjs/common';
import { Request, Response, NextFunction } from 'express';
import { Kysely } from 'kysely';
import { DATABASE_CONNECTION } from '../database.constants';
import { DB } from '../database.types';
import { tenantLocalStorage, TenantContextStore } from './tenant-context';

@Injectable()
export class TenantContextMiddleware implements NestMiddleware {
  private readonly logger = new Logger('TenantMiddleware');

  constructor(@Inject(DATABASE_CONNECTION) private readonly db: Kysely<DB>) {}

  async use(req: Request, res: Response, next: NextFunction) {
    const startTime = Date.now();
    const { method, url, ip } = req;

    try {
      const rawHost = req.headers['x-tenant-domain'] || req.headers.host;

      this.logger.log(`→ [${method}] ${url} | IP: ${ip} | Host: ${rawHost || 'MISSING'}`);

      if (!rawHost) {
        throw new NotFoundException(
          'Unable to resolve storefront tenant domain identifier.',
        );
      }

      const domainIdentifier = (rawHost as string).split(':')[0].toLowerCase();

      const tenant = await this.db
        .selectFrom('tenants')
        .select(['id', 'name', 'domain_identifier', 'storage_key', 'is_active'])
        .where('domain_identifier', '=', domainIdentifier)
        .executeTakeFirst();

      if (!tenant) {
        throw new NotFoundException(
          `Storefront tenant domain "${domainIdentifier}" is not registered.`,
        );
      }

      if (!tenant.is_active) {
        throw new NotFoundException(
          `The storefront tenant space "${domainIdentifier}" is temporarily deactivated.`,
        );
      }

      const featureRows = await this.db
        .selectFrom('tenant_features')
        .innerJoin('platform_features', 'platform_features.id', 'tenant_features.feature_id')
        .select('platform_features.slug')
        .where('tenant_features.tenant_id', '=', tenant.id)
        .where('tenant_features.is_enabled', '=', true)
        .where('platform_features.is_active', '=', true)
        .execute();

      const enabledFeatureSlugs = featureRows.map((f) => f.slug);

      const store: TenantContextStore = {
        id: tenant.id,
        domainIdentifier: tenant.domain_identifier,
        storageKey: tenant.storage_key,
        enabledFeatureSlugs,
      };

      (req as any).tenant = {
        id: tenant.id,
        name: tenant.name,
        domain_identifier: tenant.domain_identifier,
        storage_key: tenant.storage_key,
        enabled_feature_slugs: enabledFeatureSlugs,
      };

      const duration = Date.now() - startTime;
      this.logger.log(
        `✓ [${method}] ${url} | Tenant: ${tenant.name} (ID: ${tenant.id}) | Features: ${enabledFeatureSlugs.length} | Duration: ${duration}ms`,
      );

      tenantLocalStorage.run(store, () => next());
    } catch (error) {
      const duration = Date.now() - startTime;

      if (!(error instanceof NotFoundException)) {
        const errorMessage = error instanceof Error ? error.message : 'Unknown error';
        this.logger.error(
          `✖ [${method}] ${url} | Status: 500 | Duration: ${duration}ms | Error: ${errorMessage}`,
        );
      }

      throw error;
    }
  }
}
