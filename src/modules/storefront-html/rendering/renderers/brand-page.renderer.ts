import { Injectable } from '@nestjs/common';
import { StorefrontPageType } from '../../routes/storefront-page-type.enum';
import {
  StorefrontPageRenderer,
  StorefrontRenderContext,
} from '../storefront-page-renderer.interface';
import { BrandPageDataLoader } from '../../page-data/brand-page-data.loader';
import { BrandPageTemplate } from '../../templates/brand-page.template';

@Injectable()
export class BrandPageRenderer implements StorefrontPageRenderer {
  readonly pageType = StorefrontPageType.BRAND;

  constructor(
    private readonly loader: BrandPageDataLoader,
    private readonly template: BrandPageTemplate,
  ) {}

  async render(context: StorefrontRenderContext): Promise<string> {
    const slug = context.route.params.slug;
    if (!slug) {
      throw new Error('Brand slug is required for brand page rendering');
    }
    const pageData = await this.loader.load(
      context.tenantId,
      context.tenantDomain,
      slug,
    );
    return this.template.render(pageData);
  }
}
