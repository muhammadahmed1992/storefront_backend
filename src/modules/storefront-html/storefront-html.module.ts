import { Module } from '@nestjs/common';
import { StorefrontHtmlController } from './storefront-html.controller';
import { StorefrontHtmlService } from './storefront-html.service';
import { HtmlCacheService } from './services/html-cache.service';
import { HtmlCacheInvalidationService } from './services/html-cache-invalidation.service';
import { HtmlRenderingService } from './services/html-rendering.service';
import { PageRendererRegistry } from './rendering/page-renderer.registry';
import { StorefrontHtmlRendererBootstrap } from './storefront-html-renderer.bootstrap';

@Module({
  controllers: [StorefrontHtmlController],
  providers: [
    HtmlCacheService,
    HtmlCacheInvalidationService,
    HtmlRenderingService,
    PageRendererRegistry,
    StorefrontHtmlService,
    StorefrontHtmlRendererBootstrap,
  ],
  exports: [
    StorefrontHtmlService,
    HtmlCacheService,
    HtmlCacheInvalidationService,
    HtmlRenderingService,
    PageRendererRegistry,
  ],
})
export class StorefrontHtmlModule {}
