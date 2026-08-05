import { Injectable, NotFoundException } from '@nestjs/common';
import { ProductsService } from '@Modules/products/products.service';
import {
  buildCanonicalProductPath,
  decodeRouteSegment,
  isCanonicalProductPath,
  isPhase5ProductPath,
  normalizeStorefrontPathname,
  parseProductPath,
} from '../../../shared/routes/product-routes.contract';
import {
  pickVariantBySku,
  resolveBrandSlug,
} from '../page-data/product-page.mapper';
import {
  buildProductBySlugParsedQuery,
} from '../utils/parsed-query.factory';

@Injectable()
export class ProductCanonicalRedirectService {
  constructor(private readonly productsService: ProductsService) {}

  /**
   * Returns a permanent redirect target for legacy product URLs, or null when
   * the request is already canonical or not a product route.
   */
  async resolveRedirect(
    pathname: string,
    query: Record<string, string | undefined> = {},
  ): Promise<string | null> {
    const path = normalizeStorefrontPathname(pathname);
    if (isCanonicalProductPath(path)) {
      return null;
    }

    if (isPhase5ProductPath(path)) {
      const phase5Match = path.match(/^\/brands\/([^/]+)\/products\/([^/]+)\/([^/]+)$/);
      if (phase5Match) {
        return buildCanonicalProductPath(
          decodeRouteSegment(phase5Match[1]),
          decodeRouteSegment(phase5Match[2]),
          decodeRouteSegment(phase5Match[3]),
        );
      }
    }

    const parsed = parseProductPath(path);
    if (!parsed) {
      return null;
    }

    const legacySku = query.sku?.trim() || undefined;
    const product = await this.loadProduct(parsed.params);
    const brandSlug = resolveBrandSlug(product);
    const productSlug = String(product.slug ?? parsed.params.slug ?? product.id ?? '');
    const selectedVariant = pickVariantBySku(product, legacySku);
    const variantSku = selectedVariant?.sku ? String(selectedVariant.sku) : '';

    if (!brandSlug || !productSlug || !variantSku) {
      throw new NotFoundException('Product not found');
    }

    const canonical = buildCanonicalProductPath(brandSlug, productSlug, variantSku);
    if (canonical === path) {
      return null;
    }

    return canonical;
  }

  private async loadProduct(
    params: Record<string, string>,
  ): Promise<Record<string, unknown>> {
    if (params.id) {
      return this.productsService.findOne(Number(params.id)) as Promise<Record<string, unknown>>;
    }

    const slug = String(params.slug ?? '').trim();
    if (!slug) {
      throw new NotFoundException('Product slug is required');
    }

    const listResult = await this.productsService.findAll(
      { purchasable: true },
      buildProductBySlugParsedQuery(slug),
    );
    const match = ((listResult.data ?? []) as Array<Record<string, unknown>>)[0];
    if (!match?.id) {
      throw new NotFoundException(`Product "${slug}" not found`);
    }

    return this.productsService.findOne(Number(match.id)) as Promise<Record<string, unknown>>;
  }
}
