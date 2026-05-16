import { Injectable, NestMiddleware, Inject, NotFoundException } from '@nestjs/common';
import { Request, Response, NextFunction } from 'express';
import { JwtService } from '@nestjs/jwt';
import { Kysely } from 'kysely';
import { DATABASE_CONNECTION } from '../database.constants';
import { DB, Tenant } from '../database.interface'; // 💡 Tenant helper ko import karein
import { tenantLocalStorage } from './tenant-context';

@Injectable()
export class TenantContextMiddleware implements NestMiddleware {
  constructor(
    @Inject(DATABASE_CONNECTION) private readonly db: Kysely<DB>,
    private readonly jwtService: JwtService,
  ) {}

  async use(req: Request, res: Response, next: NextFunction) {
    // 💡 Typing Fix: Isko Tenant type dein kyunki DB se direct row aa rahi hai
    let tenantRecord: Tenant | undefined = undefined;

    // STRATEGY A: Parse Back-Office Admin Session Token from cookies
    const cookies = (req as unknown as { cookies?: Record<string, string> }).cookies;
    const token = cookies?.['admin_auth_token'];

    if (token) {
      try {
        const decoded = this.jwtService.verify<{ tenantId?: number | string }>(token, {
          secret: process.env.JWT_SECRET,
        });

        if (decoded?.tenantId !== undefined) {
          const tenantId = Number(decoded.tenantId);
          // 💡 Kisi casting ki zaroorat nahi, Kysely ab automatic type handle karega
          tenantRecord = await this.db
            .selectFrom('tenants')
            .selectAll()
            .where('id', '=', tenantId)
            .where('is_active', '=', true)
            .executeTakeFirst();
        }
      } catch {
        // fall through to Strategy B if token is invalid or expired
      }
    }

    // STRATEGY B: Resolve tenant via inbound host domain
    if (!tenantRecord) {
      const rawHost = String(req.headers.host || '');
      const domainIdentifier = rawHost.split(':')[0].toLowerCase();

      tenantRecord = await this.db
        .selectFrom('tenants')
        .selectAll()
        .where('domain_identifier', '=', domainIdentifier)
        .where('is_active', '=', true)
        .executeTakeFirst();
    }

    if (!tenantRecord) {
      throw new NotFoundException(
        'Multi-Tenancy Isolation Error: No active configuration matches the current context.',
      );
    }

    tenantLocalStorage.run(
      {
        id: Number(tenantRecord.id),
        domainIdentifier: tenantRecord.domain_identifier,
        storageKey: tenantRecord.storage_key,
        featureFlags: tenantRecord.feature_flags, // database.interface.ts ki wajah se yeh perfectly typed hai
      },
      () => {
        next();
      },
    );
  }
}
