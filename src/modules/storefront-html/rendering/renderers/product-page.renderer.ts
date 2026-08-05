import { Injectable } from '@nestjs/common';
import { StorefrontPageType } from '../../routes/storefront-page-type.enum';
import {
  StorefrontPageRenderer,
  StorefrontRenderContext,
} from '../storefront-page-renderer.interface';
import { ProductPageDataLoader } from '../../page-data/product-page-data.loader';
import { ProductPageTemplate } from '../../templates/product-page.template';

@Injectable()
export class ProductPageRenderer implements StorefrontPageRenderer {
  readonly pageType = StorefrontPageType.PRODUCT;

  constructor(
    private readonly loader: ProductPageDataLoader,
    private readonly template: ProductPageTemplate,
  ) {}

  async render(context: StorefrontRenderContext): Promise<string> {
    const {
      brandSlug,
      productSlug,
      variantSku,
      slug,
      legacyId,
      categorySlug,
      sku,
    } = context.route.params;

    if (brandSlug && productSlug && variantSku) {
      const pageData = await this.loader.load(
        context.tenantId,
        context.tenantDomain,
        { brandSlug, productSlug, variantSku },
      );
      return this.template.render(pageData);
    }

    if (!slug && !legacyId) {
      throw new Error('Product slug or legacy id is required for product page rendering');
    }

    const pageData = await this.loader.load(
      context.tenantId,
      context.tenantDomain,
      { slug, legacyId, categorySlug, sku },
    );
    return this.template.render(pageData);
  }
}
