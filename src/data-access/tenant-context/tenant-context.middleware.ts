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

function isOperationalPath(path: string): boolean {
  const normalized = path.split('?')[0];
  return OPERATIONAL_PATH_PREFIXES.some(
    (prefix) => normalized === prefix || normalized.startsWith(`${prefix}/`),
  );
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

  async use(req: Request, res: Response, next: NextFunction) {
    const startTime = Date.now();
    const { method, url, ip } = req;
    const path = req.path || req.url?.split('?')[0] || '';

    if (isOperationalPath(path)) {
      return next();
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
