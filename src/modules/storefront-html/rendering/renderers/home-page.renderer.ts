import { Injectable } from '@nestjs/common';
import { StorefrontPageType } from '../../routes/storefront-page-type.enum';
import {
  StorefrontPageRenderer,
  StorefrontRenderContext,
} from '../storefront-page-renderer.interface';
import { HomePageDataLoader } from '../../page-data/home-page-data.loader';
import { HomePageTemplate } from '../../templates/home-page.template';

@Injectable()
export class HomePageRenderer implements StorefrontPageRenderer {
  readonly pageType = StorefrontPageType.HOME;

  constructor(
    private readonly loader: HomePageDataLoader,
    private readonly template: HomePageTemplate,
  ) {}

  async render(context: StorefrontRenderContext): Promise<string> {
    const pageData = await this.loader.load(context.tenantId, context.tenantDomain);
    return this.template.render(pageData);
  }
}
