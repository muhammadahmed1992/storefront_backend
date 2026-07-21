import {
  Controller,
  Get,
  NotFoundException,
  Param,
  Req,
  Res,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ApiExcludeController } from '@nestjs/swagger';
import { Request, Response } from 'express';
import { isStorefrontHtmlRoute } from './routes/storefront-route.resolver';
import { StorefrontHtmlService } from './storefront-html.service';
import { STOREFRONT_HTML_ENABLED_ENV } from './constants/storefront-html.constants';

@ApiExcludeController()
@Controller()
export class StorefrontHtmlController {
  private readonly enabled: boolean;

  constructor(
    private readonly storefrontHtml: StorefrontHtmlService,
    configService: ConfigService,
  ) {
    this.enabled = configService.get<string>(STOREFRONT_HTML_ENABLED_ENV, 'false') === 'true';
  }

  @Get()
  async home(@Req() req: Request, @Res() res: Response) {
    return this.deliver(req.path || '/', res);
  }

  @Get('products')
  async products(@Req() req: Request, @Res() res: Response) {
    return this.deliver(req.path, res);
  }

  @Get('categories')
  async categoriesIndex(@Req() req: Request, @Res() res: Response) {
    return this.deliver(req.path, res);
  }

  @Get('categories/:slug')
  async category(@Param('slug') _slug: string, @Req() req: Request, @Res() res: Response) {
    return this.deliver(req.path, res);
  }

  @Get('brands')
  async brandsIndex(@Req() req: Request, @Res() res: Response) {
    return this.deliver(req.path, res);
  }

  @Get('brands/:slug')
  async brand(@Param('slug') _slug: string, @Req() req: Request, @Res() res: Response) {
    return this.deliver(req.path, res);
  }

  @Get('campaigns')
  async campaignsIndex(@Req() req: Request, @Res() res: Response) {
    return this.deliver(req.path, res);
  }

  @Get('campaigns/:slug')
  async campaign(@Param('slug') _slug: string, @Req() req: Request, @Res() res: Response) {
    return this.deliver(req.path, res);
  }

  @Get('product/:slugOrId')
  async legacyProduct(@Param('slugOrId') _slugOrId: string, @Req() req: Request, @Res() res: Response) {
    return this.deliver(req.path, res);
  }

  @Get(':categorySlug/:productSlug')
  async canonicalProduct(
    @Param('categorySlug') _categorySlug: string,
    @Param('productSlug') _productSlug: string,
    @Req() req: Request,
    @Res() res: Response,
  ) {
    return this.deliver(req.path, res);
  }

  private async deliver(pathname: string, res: Response) {
    if (!this.enabled) {
      throw new NotFoundException('Server-generated storefront HTML is disabled');
    }

    if (!isStorefrontHtmlRoute(pathname)) {
      throw new NotFoundException(`No server HTML available for "${pathname}"`);
    }

    const { tenantId, tenantDomain } = this.storefrontHtml.getTenantContextFromRequest();
    const result = await this.storefrontHtml.getOrRender(pathname, tenantId, tenantDomain);

    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader('X-Storefront-Html-Cache', result.cacheHit ? 'HIT' : 'MISS');
    res.setHeader('X-Storefront-Html-Cache-Key', result.cacheKey);
    res.status(200).send(result.html);
  }
}
