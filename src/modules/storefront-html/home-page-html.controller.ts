import {
  Controller,
  Get,
  NotFoundException,
  Req,
  Res,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ApiExcludeController } from '@nestjs/swagger';
import { Request, Response } from 'express';
import { StorefrontHtmlService } from './storefront-html.service';
import { STOREFRONT_HTML_ENABLED_ENV } from './constants/storefront-html.constants';

/** Phase 11.2 — home SSR only (excluded from `/api` global prefix). */
@ApiExcludeController()
@Controller()
export class HomePageHtmlController {
  private readonly enabled: boolean;

  constructor(
    private readonly storefrontHtml: StorefrontHtmlService,
    configService: ConfigService,
  ) {
    this.enabled = configService.get<string>(STOREFRONT_HTML_ENABLED_ENV, 'false') === 'true';
  }

  @Get()
  async home(@Req() req: Request, @Res() res: Response) {
    if (!this.enabled) {
      throw new NotFoundException('Server-generated storefront HTML is disabled');
    }

    const pathname = req.path || '/';
    const { tenantId, tenantDomain } = this.storefrontHtml.getTenantContextFromRequest();
    const result = await this.storefrontHtml.getOrRender(pathname, tenantId, tenantDomain);

    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader('X-Storefront-Html-Cache', result.cacheHit ? 'HIT' : 'MISS');
    res.setHeader('X-Storefront-Html-Cache-Key', result.cacheKey);
    res.status(200).send(result.html);
  }
}
