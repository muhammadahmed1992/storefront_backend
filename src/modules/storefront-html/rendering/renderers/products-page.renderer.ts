import { Injectable } from '@nestjs/common';
import { StorefrontPageType } from '../../routes/storefront-page-type.enum';
import {
  StorefrontPageRenderer,
  StorefrontRenderContext,
} from '../storefront-page-renderer.interface';
import { ProductsPageDataLoader } from '../../page-data/products-page-data.loader';
import { ProductsPageTemplate } from '../../templates/products-page.template';

@Injectable()
export class ProductsPageRenderer implements StorefrontPageRenderer {
  readonly pageType = StorefrontPageType.PRODUCTS;

  constructor(
    private readonly loader: ProductsPageDataLoader,
    private readonly template: ProductsPageTemplate,
  ) {}

  async render(context: StorefrontRenderContext): Promise<string> {
    const pageData = await this.loader.load(
      context.tenantId,
      context.tenantDomain,
    );
    return this.template.render(pageData);
  }
}
