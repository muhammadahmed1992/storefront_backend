import { Injectable, OnModuleInit } from '@nestjs/common';
import { StorefrontPageType } from './routes/storefront-page-type.enum';
import { PageRendererRegistry } from './rendering/page-renderer.registry';
import { StubStorefrontPageRenderer } from './rendering/renderers/stub-page.renderer';
import { HomePageRenderer } from './rendering/renderers/home-page.renderer';

@Injectable()
export class StorefrontHtmlRendererBootstrap implements OnModuleInit {
  constructor(
    private readonly registry: PageRendererRegistry,
    private readonly homePageRenderer: HomePageRenderer,
  ) {}

  onModuleInit() {
    this.registry.register(this.homePageRenderer);

    for (const pageType of Object.values(StorefrontPageType)) {
      if (pageType === StorefrontPageType.HOME) continue;
      this.registry.register(new StubStorefrontPageRenderer(pageType));
    }
  }
}
