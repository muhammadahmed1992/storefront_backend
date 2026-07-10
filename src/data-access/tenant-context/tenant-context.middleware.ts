import {
  Injectable,
  NestMiddleware,
  NotFoundException,
  ForbiddenException,
  Logger,
} from '@nestjs/common';
import { Request, Response, NextFunction } from 'express';
import { TenantDomainCacheService } from './tenant-domain-cache.service';
import { tenantLocalStorage } from './tenant-context';
import { toRequestTenant, toTenantContextStore } from './cached-tenant.context';

const OPERATIONAL_PATH_PREFIXES = ['/health', '/docs', '/docs-json'];

/** Routes that operate at platform scope — no tenant domain required. */
const PLATFORM_PATH_PREFIXES = [
  '/admin/tenants',
  '/admin/features',
  '/auth/logout',
  '/auth/me',
];

/** Routes that use tenant context when available but do not require it. */
const OPTIONAL_TENANT_PATH_PREFIXES = ['/auth/login'];

function normalizeRequestPath(path: string): string {
  const withoutQuery = path.split('?')[0];
  if (withoutQuery.startsWith('/api/')) {
    return withoutQuery.slice(4);
  }
  if (withoutQuery === '/api') {
    return '/';
  }
  return withoutQuery;
}

function matchesPathPrefix(normalized: string, prefix: string): boolean {
  return normalized === prefix || normalized.startsWith(`${prefix}/`);
}

function isOperationalPath(path: string): boolean {
  const normalized = normalizeRequestPath(path);
  return OPERATIONAL_PATH_PREFIXES.some((prefix) => matchesPathPrefix(normalized, prefix));
}

function isPlatformPath(path: string): boolean {
  const normalized = normalizeRequestPath(path);
  return PLATFORM_PATH_PREFIXES.some((prefix) => matchesPathPrefix(normalized, prefix));
}

function isOptionalTenantPath(path: string): boolean {
  const normalized = normalizeRequestPath(path);
  return OPTIONAL_TENANT_PATH_PREFIXES.some((prefix) => matchesPathPrefix(normalized, prefix));
}

function parseOriginHostname(origin: string): string | null {
  try {
    return new URL(origin).hostname.toLowerCase();
  } catch {
    return null;
  }
}

/**
 * Resolve tenant domain from request headers.
 * Priority: x-tenant-domain → Origin hostname → Host
 *
 * Origin is required for browser CORS preflight (OPTIONS), which does not carry
 * x-tenant-domain. Host often points at the API server (e.g. localhost:3000).
 */
function resolveDomainIdentifier(req: Request): string {
  const explicit = req.headers['x-tenant-domain'];
  if (explicit && typeof explicit === 'string') {
    return explicit.split(':')[0].toLowerCase();
  }

  const origin = req.headers.origin;
  if (origin && typeof origin === 'string') {
    const originHostname = parseOriginHostname(origin);
    if (originHostname) {
      return originHostname;
    }
  }

  const rawHost = req.headers.host;
  if (!rawHost) {
    throw new NotFoundException(
      'Unable to resolve storefront tenant domain identifier.',
    );
  }
  return (rawHost as string).split(':')[0].toLowerCase();
}

/**
 * When multiple domain signals are present, they must agree.
 */
function assertDomainHeaderConsistency(req: Request, domainIdentifier: string): void {
  const origin = req.headers.origin;
  if (origin && typeof origin === 'string') {
    const originHostname = parseOriginHostname(origin);
    if (!originHostname) {
      throw new ForbiddenException('Invalid Origin header.');
    }
    if (originHostname !== domainIdentifier) {
      throw new ForbiddenException(
        'Origin does not match the resolved tenant domain.',
      );
    }
  }

  const explicit = req.headers['x-tenant-domain'];
  if (explicit && typeof explicit === 'string') {
    const explicitDomain = explicit.split(':')[0].toLowerCase();
    if (explicitDomain !== domainIdentifier) {
      throw new ForbiddenException(
        'x-tenant-domain does not match the resolved tenant domain.',
      );
    }
  }
}

@Injectable()
export class TenantContextMiddleware implements NestMiddleware {
  private readonly logger = new Logger('TenantMiddleware');

  constructor(
    private readonly tenantDomainCache: TenantDomainCacheService,
  ) {}

  /**
   * Login may run with or without a resolved tenant (super-admin vs storefront user).
   */
  private async runWithOptionalTenant(
    req: Request,
    res: Response,
    next: NextFunction,
    startTime: number,
    method: string,
    url: string,
    ip: string | undefined,
  ) {
    try {
      const domainIdentifier = resolveDomainIdentifier(req);
      assertDomainHeaderConsistency(req, domainIdentifier);

      this.logger.log(
        `→ [${method}] ${url} | IP: ${ip} | Domain: ${domainIdentifier} (optional tenant)`,
      );

      const tenant = await this.tenantDomainCache.resolve(domainIdentifier);

      if (!tenant) {
        this.logger.log(
          `○ [${method}] ${url} | No active tenant for domain — continuing without tenant context`,
        );
        return next();
      }

      const store = toTenantContextStore(tenant);
      (req as any).tenant = toRequestTenant(tenant);

      const duration = Date.now() - startTime;
      this.logger.log(
        `✓ [${method}] ${url} | Tenant: ${tenant.name} (ID: ${tenant.id}) | Duration: ${duration}ms`,
      );

      return tenantLocalStorage.run(store, () => next());
    } catch (error) {
      this.logger.log(
        `○ [${method}] ${url} | Optional tenant resolution failed — continuing without tenant context`,
      );
      return next();
    }
  }

  async use(req: Request, res: Response, next: NextFunction) {
    const startTime = Date.now();
    const { method, url, ip } = req;
    const path = req.path || req.url?.split('?')[0] || '';

    if (isOperationalPath(path)) {
      return next();
    }

    if (isPlatformPath(path)) {
      this.logger.log(
        `→ [${method}] ${url} | IP: ${ip} | Platform route (tenant resolution skipped)`,
      );
      return next();
    }

    if (isOptionalTenantPath(path)) {
      return this.runWithOptionalTenant(req, res, next, startTime, method, url, ip);
    }

    try {
      const domainIdentifier = resolveDomainIdentifier(req);

      this.logger.log(
        `→ [${method}] ${url} | IP: ${ip} | Domain: ${domainIdentifier}`,
      );

      assertDomainHeaderConsistency(req, domainIdentifier);

      const tenant = await this.tenantDomainCache.resolve(domainIdentifier);

      if (!tenant) {
        throw new NotFoundException(
          `Storefront tenant domain "${domainIdentifier}" is not registered or is inactive.`,
        );
      }

      const store = toTenantContextStore(tenant);
      (req as any).tenant = toRequestTenant(tenant);

      const duration = Date.now() - startTime;
      this.logger.log(
        `✓ [${method}] ${url} | Tenant: ${tenant.name} (ID: ${tenant.id}) | Features: ${tenant.enabledFeatureSlugs.length} | Duration: ${duration}ms`,
      );

      tenantLocalStorage.run(store, () => next());
    } catch (error) {
      const duration = Date.now() - startTime;

      if (!(error instanceof NotFoundException) && !(error instanceof ForbiddenException)) {
        const errorMessage = error instanceof Error ? error.message : 'Unknown error';
        this.logger.error(
          `✖ [${method}] ${url} | Status: 500 | Duration: ${duration}ms | Error: ${errorMessage}`,
        );
      }

      throw error;
    }
  }
}
