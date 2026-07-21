import { Injectable } from '@nestjs/common';
import { escapeHtml } from '@Common/utils/escape-html.util';
import { StorefrontPageType } from '../../routes/storefront-page-type.enum';
import {
  StorefrontPageRenderer,
  StorefrontRenderContext,
} from '../storefront-page-renderer.interface';

/**
 * Phase 11.1 placeholder renderer.
 * Future phases will delegate to shared storefront templates/components.
 */
@Injectable()
export class StubStorefrontPageRenderer implements StorefrontPageRenderer {
  readonly pageType: StorefrontPageType;

  constructor(pageType: StorefrontPageType) {
    this.pageType = pageType;
  }

  async render(context: StorefrontRenderContext): Promise<string> {
    const { tenantId, tenantDomain, route, pageType } = context;
    const paramsJson = escapeHtml(JSON.stringify(route.params));

    return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Storefront — ${escapeHtml(pageType)}</title>
</head>
<body
  data-storefront-page="${escapeHtml(pageType)}"
  data-tenant-id="${tenantId}"
  data-tenant-domain="${escapeHtml(tenantDomain)}"
  data-pathname="${escapeHtml(route.pathname)}"
  data-route-params="${paramsJson}"
>
  <!-- Phase 11.1 server-generated HTML placeholder -->
</body>
</html>`;
  }
}
