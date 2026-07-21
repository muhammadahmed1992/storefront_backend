import { Injectable, OnModuleInit } from '@nestjs/common';
import { StorefrontPageType } from './routes/storefront-page-type.enum';
import { PageRendererRegistry } from './rendering/page-renderer.registry';
import { StubStorefrontPageRenderer } from './rendering/renderers/stub-page.renderer';

@Injectable()
export class StorefrontHtmlRendererBootstrap implements OnModuleInit {
  constructor(private readonly registry: PageRendererRegistry) {}

  onModuleInit() {
    for (const pageType of Object.values(StorefrontPageType)) {
      this.registry.register(new StubStorefrontPageRenderer(pageType));
    }
  }
}
