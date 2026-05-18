// src/database/tenant-context/tenant-context.middleware.ts
import { Injectable, NestMiddleware, NotFoundException, Inject } from '@nestjs/common';
import { Request, Response, NextFunction } from 'express';
import { Kysely } from 'kysely';
import { DATABASE_CONNECTION } from '../database.constants';
import { DB } from '../database.types';

@Injectable()
export class TenantContextMiddleware implements NestMiddleware {
  // Inject the Kysely instance using your defined token constant
  constructor(
    @Inject(DATABASE_CONNECTION) private readonly db: Kysely<DB>
  ) {}

  async use(req: Request, res: Response, next: NextFunction) {
    // 1. Resolve host domain (ideal for SSR/ISR fetches) or fall back to custom header
    const rawHost = req.headers['x-tenant-domain'] || req.headers.host;
    
    if (!rawHost) {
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
      throw new NotFoundException(`Storefront tenant domain "${domainIdentifier}" is not registered.`);
    }

    if (!tenant.is_active) {
      throw new NotFoundException(`The storefront tenant space "${domainIdentifier}" is temporarily deactivated.`);
    }

    // 4. Attach context securely to the execution context object
    (req as any).tenant = {
      id: tenant.id,
      name: tenant.name,
      domain_identifier: tenant.domain_identifier,
      storage_key: tenant.storage_key,
    };

    next();
  }
}