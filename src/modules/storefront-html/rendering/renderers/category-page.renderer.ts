import { Injectable } from '@nestjs/common';
import { StorefrontPageType } from '../../routes/storefront-page-type.enum';
import {
  StorefrontPageRenderer,
  StorefrontRenderContext,
} from '../storefront-page-renderer.interface';
import { CategoryPageDataLoader } from '../../page-data/category-page-data.loader';
import { CategoryPageTemplate } from '../../templates/category-page.template';

@Injectable()
export class CategoryPageRenderer implements StorefrontPageRenderer {
  readonly pageType = StorefrontPageType.CATEGORY;

  constructor(
    private readonly loader: CategoryPageDataLoader,
    private readonly template: CategoryPageTemplate,
  ) {}

  async render(context: StorefrontRenderContext): Promise<string> {
    const slug = context.route.params.slug;
    if (!slug) {
      throw new Error('Category slug is required for category page rendering');
    }
    const pageData = await this.loader.load(
      context.tenantId,
      context.tenantDomain,
      slug,
    );
    return this.template.render(pageData);
  }
}
