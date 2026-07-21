export interface HtmlCacheEntry {
  html: string;
  cachedAt: number;
}

export interface HtmlCacheStats {
  size: number;
  tenantCount: number;
}
