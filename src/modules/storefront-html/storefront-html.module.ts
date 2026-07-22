import { Module, NestModule, MiddlewareConsumer, RequestMethod } from '@nestjs/common';
import { ProductsModule } from '@Modules/products/products.module';
import { CategoriesModule } from '@Modules/categories/categories.module';
import { CampaignsModule } from '@Modules/campaigns/campaigns.module';
import { AdminModule } from '@Modules/admin/admin.module';
import { StorefrontHtmlService } from './storefront-html.service';
import { HtmlRenderingService } from './services/html-rendering.service';
import { PageRendererRegistry } from './rendering/page-renderer.registry';
import { StorefrontHtmlRendererBootstrap } from './storefront-html-renderer.bootstrap';
import { HomePageDataLoader } from './page-data/home-page-data.loader';
import { HomePageTemplate } from './templates/home-page.template';
import { HomePageRenderer } from './rendering/renderers/home-page.renderer';
import { StorefrontHtmlMiddleware } from './storefront-html.middleware';
import { HomePageHtmlController } from './home-page-html.controller';

@Module({
  imports: [ProductsModule, CategoriesModule, CampaignsModule, AdminModule],
  controllers: [HomePageHtmlController],
  providers: [
    HtmlRenderingService,
    PageRendererRegistry,
    StorefrontHtmlService,
    StorefrontHtmlRendererBootstrap,
    HomePageDataLoader,
    HomePageTemplate,
    HomePageRenderer,
    StorefrontHtmlMiddleware,
  ],
  exports: [StorefrontHtmlService, HtmlRenderingService, PageRendererRegistry],
})
export class StorefrontHtmlModule implements NestModule {
  configure(consumer: MiddlewareConsumer) {
    consumer
      .apply(StorefrontHtmlMiddleware)
      .forRoutes({ path: '{*splat}', method: RequestMethod.GET });
  }
}
