import { Injectable, Logger } from '@nestjs/common';
import { HtmlCacheEntry, HtmlCacheStats } from '../cache/html-cache.types';

/** In-memory HTML cache — rendered storefront pages only (not API responses). */
@Injectable()
export class HtmlCacheService {
  private readonly logger = new Logger(HtmlCacheService.name);
  private readonly store = new Map<string, HtmlCacheEntry>();

  get(key: string): string | null {
    const entry = this.store.get(key);
    return entry?.html ?? null;
  }

  has(key: string): boolean {
    return this.store.has(key);
  }

  set(key: string, html: string): void {
    this.store.set(key, {
      html,
      cachedAt: Date.now(),
    });
  }

  delete(key: string): boolean {
    return this.store.delete(key);
  }

  deleteByPrefix(prefix: string): number {
    let removed = 0;
    for (const key of this.store.keys()) {
      if (key.startsWith(prefix)) {
        this.store.delete(key);
        removed += 1;
      }
    }
    if (removed > 0) {
      this.logger.debug(`Removed ${removed} HTML cache entries with prefix "${prefix}"`);
    }
    return removed;
  }

  clear(): void {
    this.store.clear();
  }

  getStats(): HtmlCacheStats {
    const tenantIds = new Set<number>();
    for (const key of this.store.keys()) {
      const match = key.match(/^tenant:(\d+):/);
      if (match) {
        tenantIds.add(Number(match[1]));
      }
    }
    return {
      size: this.store.size,
      tenantCount: tenantIds.size,
    };
  }
}
