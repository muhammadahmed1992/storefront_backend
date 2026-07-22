import { Global, Module } from '@nestjs/common';
import { HtmlCacheService } from './services/html-cache.service';
import { HtmlCacheInvalidationService } from './services/html-cache-invalidation.service';

/** Cache layer only — safe to import from catalog/marketing modules without circular deps. */
@Global()
@Module({
  providers: [HtmlCacheService, HtmlCacheInvalidationService],
  exports: [HtmlCacheService, HtmlCacheInvalidationService],
})
export class StorefrontHtmlCacheModule {}
