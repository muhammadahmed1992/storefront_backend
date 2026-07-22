import { Injectable } from '@nestjs/common';
import { StorefrontPageType } from '../../routes/storefront-page-type.enum';
import {
  StorefrontPageRenderer,
  StorefrontRenderContext,
} from '../storefront-page-renderer.interface';
import { CampaignPageDataLoader } from '../../page-data/campaign-page-data.loader';
import { CampaignPageTemplate } from '../../templates/campaign-page.template';

@Injectable()
export class CampaignPageRenderer implements StorefrontPageRenderer {
  readonly pageType = StorefrontPageType.CAMPAIGN;

  constructor(
    private readonly loader: CampaignPageDataLoader,
    private readonly template: CampaignPageTemplate,
  ) {}

  async render(context: StorefrontRenderContext): Promise<string> {
    const slug = context.route.params.slug;
    if (!slug) {
      throw new Error('Campaign slug is required for campaign page rendering');
    }
    const pageData = await this.loader.load(
      context.tenantId,
      context.tenantDomain,
      slug,
    );
    return this.template.render(pageData);
  }
}
