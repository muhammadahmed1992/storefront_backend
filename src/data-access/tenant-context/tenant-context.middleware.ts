import { Injectable, NestMiddleware, NotFoundException, Inject, Logger } from '@nestjs/common';
import { Request, Response, NextFunction } from 'express';
import { Kysely } from 'kysely';
import { DATABASE_CONNECTION } from '../database.constants';
import { DB } from '../database.types';

@Injectable()
export class TenantContextMiddleware implements NestMiddleware {
  private readonly logger = new Logger('TenantMiddleware');

  constructor(
    @Inject(DATABASE_CONNECTION) private readonly db: Kysely<DB>
  ) {}

  async use(req: Request, res: Response, next: NextFunction) {
    const startTime = Date.now();
    const { method, url, ip } = req;

    try {
      // 1. Resolve host domain (ideal for SSR/ISR fetches) or fall back to custom header
      const rawHost = req.headers['x-tenant-domain'] || req.headers.host;
      
      this.logger.log(
        `→ [${method}] ${url} | IP: ${ip} | Host: ${rawHost || 'MISSING'}`,
      );

      if (!rawHost) {
        const duration = Date.now() - startTime;
        this.logger.error(
          `✖ [${method}] ${url} | Status: 404 | Duration: ${duration}ms | Error: Missing tenant domain identifier (no host or x-tenant-domain header)`,
        );
        throw new NotFoundException('Unable to resolve storefront tenant domain identifier.');
      }

      // Clean up host if it includes a port designation (e.g., store1.localhost:3000 -> store1.localhost)
      const domainIdentifier = (rawHost as string).split(':')[0].toLowerCase();

      // 2. Fetch the corresponding tenant using the clean Kysely API wrapper
      const tenant = await this.db
        .selectFrom('tenants')
        .select(['id', 'name', 'domain_identifier', 'storage_key', 'is_active'])
        .where('domain_identifier', '=', domainIdentifier)
        .executeTakeFirst();

      // 3. Structural Enforcement
      if (!tenant) {
        const duration = Date.now() - startTime;
        this.logger.error(
          `✖ [${method}] ${url} | Status: 404 | Duration: ${duration}ms | Error: Tenant domain "${domainIdentifier}" not registered`,
        );
        throw new NotFoundException(`Storefront tenant domain "${domainIdentifier}" is not registered.`);
      }

      if (!tenant.is_active) {
        const duration = Date.now() - startTime;
        this.logger.warn(
          `✖ [${method}] ${url} | Status: 404 | Duration: ${duration}ms | Error: Tenant "${domainIdentifier}" is deactivated`,
        );
        throw new NotFoundException(`The storefront tenant space "${domainIdentifier}" is temporarily deactivated.`);
      }

      // 4. Attach context securely to the execution context object
      (req as any).tenant = {
        id: tenant.id,
        name: tenant.name,
        domain_identifier: tenant.domain_identifier,
        storage_key: tenant.storage_key,
      };

      const duration = Date.now() - startTime;
      this.logger.log(
        `✓ [${method}] ${url} | Tenant: ${tenant.name} (ID: ${tenant.id}) | Duration: ${duration}ms`,
      );

      next();
    } catch (error) {
      const duration = Date.now() - startTime;
      
      // Log the error if it wasn't already logged above
      if (!(error instanceof NotFoundException)) {
        const errorMessage = error instanceof Error ? error.message : 'Unknown error';
        this.logger.error(
          `✖ [${method}] ${url} | Status: 500 | Duration: ${duration}ms | Error: ${errorMessage}`,
        );
      }

      // Re-throw to let NestJS exception filter handle it
      throw error;
    }
  }
}