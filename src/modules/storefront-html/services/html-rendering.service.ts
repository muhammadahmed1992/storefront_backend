import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { StorefrontPageType } from '../routes/storefront-page-type.enum';
import { ResolvedStorefrontRoute } from '../routes/storefront-route.types';
import {
  RenderedStorefrontPage,
  StorefrontRenderContext,
} from '../rendering/storefront-page-renderer.interface';
import { PageRendererRegistry } from '../rendering/page-renderer.registry';

@Injectable()
export class HtmlRenderingService {
  constructor(private readonly registry: PageRendererRegistry) {}

  async render(
    route: ResolvedStorefrontRoute,
    tenantId: number,
    tenantDomain: string,
  ): Promise<RenderedStorefrontPage> {
    if (!route.pageType) {
      throw new BadRequestException('Route is not renderable');
    }

    const renderer = this.registry.get(route.pageType);
    if (!renderer) {
      throw new NotFoundException(`No renderer registered for page type "${route.pageType}"`);
    }

    const context: StorefrontRenderContext = {
      tenantId,
      tenantDomain,
      route,
      pageType: route.pageType,
    };

    const html = await renderer.render(context);
    return { html, pageType: route.pageType };
  }

  supports(pageType: StorefrontPageType): boolean {
    return this.registry.get(pageType) != null;
  }
}
