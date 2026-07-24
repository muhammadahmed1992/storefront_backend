import { Injectable, OnModuleInit } from '@nestjs/common';
import { StorefrontPageType } from './routes/storefront-page-type.enum';
import { PageRendererRegistry } from './rendering/page-renderer.registry';
import { StubStorefrontPageRenderer } from './rendering/renderers/stub-page.renderer';
import { HomePageRenderer } from './rendering/renderers/home-page.renderer';
import { CategoryPageRenderer } from './rendering/renderers/category-page.renderer';
import { BrandPageRenderer } from './rendering/renderers/brand-page.renderer';
import { CampaignPageRenderer } from './rendering/renderers/campaign-page.renderer';
import { ProductPageRenderer } from './rendering/renderers/product-page.renderer';
import { ProductsPageRenderer } from './rendering/renderers/products-page.renderer';

@Injectable()
export class StorefrontHtmlRendererBootstrap implements OnModuleInit {
  constructor(
    private readonly registry: PageRendererRegistry,
    private readonly homePageRenderer: HomePageRenderer,
    private readonly productsPageRenderer: ProductsPageRenderer,
    private readonly categoryPageRenderer: CategoryPageRenderer,
    private readonly brandPageRenderer: BrandPageRenderer,
    private readonly campaignPageRenderer: CampaignPageRenderer,
    private readonly productPageRenderer: ProductPageRenderer,
  ) {}

  onModuleInit() {
    this.registry.register(this.homePageRenderer);
    this.registry.register(this.productsPageRenderer);
    this.registry.register(this.categoryPageRenderer);
    this.registry.register(this.brandPageRenderer);
    this.registry.register(this.campaignPageRenderer);
    this.registry.register(this.productPageRenderer);

    for (const pageType of Object.values(StorefrontPageType)) {
      if (
        pageType === StorefrontPageType.HOME
        || pageType === StorefrontPageType.PRODUCTS
        || pageType === StorefrontPageType.CATEGORY
        || pageType === StorefrontPageType.BRAND
        || pageType === StorefrontPageType.CAMPAIGN
        || pageType === StorefrontPageType.PRODUCT
      ) {
        continue;
      }
      this.registry.register(new StubStorefrontPageRenderer(pageType));
    }
  }
}
