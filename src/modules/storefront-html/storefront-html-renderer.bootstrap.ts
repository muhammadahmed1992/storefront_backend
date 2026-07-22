import { Injectable, OnModuleInit } from '@nestjs/common';
import { StorefrontPageType } from './routes/storefront-page-type.enum';
import { PageRendererRegistry } from './rendering/page-renderer.registry';
import { StubStorefrontPageRenderer } from './rendering/renderers/stub-page.renderer';
import { HomePageRenderer } from './rendering/renderers/home-page.renderer';
import { CategoryPageRenderer } from './rendering/renderers/category-page.renderer';

@Injectable()
export class StorefrontHtmlRendererBootstrap implements OnModuleInit {
  constructor(
    private readonly registry: PageRendererRegistry,
    private readonly homePageRenderer: HomePageRenderer,
    private readonly categoryPageRenderer: CategoryPageRenderer,
  ) {}

  onModuleInit() {
    this.registry.register(this.homePageRenderer);
    this.registry.register(this.categoryPageRenderer);

    for (const pageType of Object.values(StorefrontPageType)) {
      if (pageType === StorefrontPageType.HOME || pageType === StorefrontPageType.CATEGORY) {
        continue;
      }
      this.registry.register(new StubStorefrontPageRenderer(pageType));
    }
  }
}
