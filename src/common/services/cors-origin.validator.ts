import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { TenantDomainCacheService } from '@DataAccess/tenant-context/tenant-domain-cache.service';

/**
 * Validates browser Origin headers against registered tenant domains.
 * Separate from tenant resolution — only answers "is this origin allowed for CORS?"
 */
@Injectable()
export class CorsOriginValidator {
  private readonly extraOrigins: Set<string>;
  private readonly devOrigins: Set<string>;
  private readonly isDevelopment: boolean;

  constructor(
    private readonly configService: ConfigService,
    private readonly tenantDomainCache: TenantDomainCacheService,
  ) {
    this.isDevelopment =
      this.configService.get<string>('NODE_ENV', 'development') === 'development';

    this.extraOrigins = this.parseOriginList(
      this.configService.get<string>('CORS_EXTRA_ORIGINS') ??
        this.configService.get<string>('CORS_ORIGIN'),
    );
    this.devOrigins = this.parseOriginList(
      this.configService.get<string>('CORS_DEV_ORIGINS'),
    );
  }

  /**
   * Returns whether the Origin may receive credentialed CORS responses.
   * Non-browser requests (no Origin) are allowed through.
   */
  async validateOrigin(origin: string | undefined): Promise<boolean> {
    if (!origin) {
      return true;
    }

    const normalized = origin.toLowerCase().replace(/\/$/, '');
    if (this.extraOrigins.has(normalized)) {
      return true;
    }

    let hostname: string;
    try {
      hostname = new URL(origin).hostname.toLowerCase();
    } catch {
      return false;
    }

    if (this.isDevLocalhost(hostname)) {
      return this.isDevelopment;
    }

    if (this.isDevelopment && this.devOrigins.has(normalized)) {
      return true;
    }

    if (this.tenantDomainCache.isActiveDomain(hostname)) {
      return true;
    }

    const tenant = await this.tenantDomainCache.resolve(hostname);
    return tenant !== null;
  }

  private isDevLocalhost(hostname: string): boolean {
    return hostname === 'localhost' || hostname === '127.0.0.1' || hostname === '[::1]';
  }

  private parseOriginList(raw: string | undefined): Set<string> {
    const set = new Set<string>();
    if (!raw?.trim()) return set;
    for (const part of raw.split(',')) {
      const trimmed = part.trim().toLowerCase().replace(/\/$/, '');
      if (trimmed) set.add(trimmed);
    }
    return set;
  }
}
