import { Module } from '@nestjs/common';
import { ProductsModule } from '@Modules/products/products.module';
import { CategoriesModule } from '@Modules/categories/categories.module';
import { BrandsModule } from '@Modules/brands/brands.module';
import { CampaignsModule } from '@Modules/campaigns/campaigns.module';
import { AdminModule } from '@Modules/admin/admin.module';
import { StorefrontHtmlService } from './storefront-html.service';
import { HtmlRenderingService } from './services/html-rendering.service';
import { PageRendererRegistry } from './rendering/page-renderer.registry';
import { StorefrontHtmlRendererBootstrap } from './storefront-html-renderer.bootstrap';
import { HomePageDataLoader } from './page-data/home-page-data.loader';
import { HomePageTemplate } from './templates/home-page.template';
import { HomePageRenderer } from './rendering/renderers/home-page.renderer';
import { CategoryPageDataLoader } from './page-data/category-page-data.loader';
import { CategoryPageTemplate } from './templates/category-page.template';
import { CategoryPageRenderer } from './rendering/renderers/category-page.renderer';
import { BrandPageDataLoader } from './page-data/brand-page-data.loader';
import { BrandPageTemplate } from './templates/brand-page.template';
import { BrandPageRenderer } from './rendering/renderers/brand-page.renderer';
import { CampaignPageDataLoader } from './page-data/campaign-page-data.loader';
import { CampaignPageTemplate } from './templates/campaign-page.template';
import { CampaignPageRenderer } from './rendering/renderers/campaign-page.renderer';
import { ProductPageDataLoader } from './page-data/product-page-data.loader';
import { ProductPageTemplate } from './templates/product-page.template';
import { ProductPageRenderer } from './rendering/renderers/product-page.renderer';
import { ProductsPageDataLoader } from './page-data/products-page-data.loader';
import { ProductsPageTemplate } from './templates/products-page.template';
import { ProductsPageRenderer } from './rendering/renderers/products-page.renderer';
import { StorefrontHtmlMiddleware } from './storefront-html.middleware';
import { ProductCanonicalRedirectService } from './services/product-canonical-redirect.service';
import { HomePageHtmlController } from './home-page-html.controller';

@Module({
  imports: [ProductsModule, CategoriesModule, BrandsModule, CampaignsModule, AdminModule],
  controllers: [HomePageHtmlController],
  providers: [
    HtmlRenderingService,
    PageRendererRegistry,
    StorefrontHtmlService,
    StorefrontHtmlRendererBootstrap,
    HomePageDataLoader,
    HomePageTemplate,
    HomePageRenderer,
    CategoryPageDataLoader,
    CategoryPageTemplate,
    CategoryPageRenderer,
    BrandPageDataLoader,
    BrandPageTemplate,
    BrandPageRenderer,
    CampaignPageDataLoader,
    CampaignPageTemplate,
    CampaignPageRenderer,
    ProductPageDataLoader,
    ProductPageTemplate,
    ProductPageRenderer,
    ProductsPageDataLoader,
    ProductsPageTemplate,
    ProductsPageRenderer,
    ProductCanonicalRedirectService,
    StorefrontHtmlMiddleware,
  ],
  exports: [
    StorefrontHtmlService,
    HtmlRenderingService,
    PageRendererRegistry,
    StorefrontHtmlMiddleware,
  ],
})
export class StorefrontHtmlModule {}
