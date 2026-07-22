import { Injectable, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { tenantLocalStorage } from '@DataAccess/tenant-context/tenant-context';
import {
  getCurrencyDefinition,
  normalizeCurrencyCode,
} from '@Common/constants/currency.constants';
import { isTenantFeatureEnabled } from '@Common/utils/tenant-features.util';
import { ProductsService } from '@Modules/products/products.service';
import { CampaignsService } from '@Modules/campaigns/campaigns.service';
import { AdminNavigationService } from '@Modules/admin/admin-navigation.service';
import {
  buildParsedQuery,
  buildProductBySlugParsedQuery,
  buildRelatedProductsParsedQuery,
} from '../utils/parsed-query.factory';
import { ProductPageData } from './product-page-data.types';
import {
  activeVariants,
  findBestCheckoutCampaignForProduct,
  mapRelatedProductCard,
  mapVariantPricing,
  pickDefaultVariant,
  resolveBrandSlug,
  resolveCategorySlug,
  resolveGalleryUrls,
} from './product-page.mapper';
import { sortStorefrontCampaigns } from './home-page.mapper';

const RELATED_PAGE_SIZE = 8;

export interface ProductPageLoadOptions {
  slug?: string;
  legacyId?: string;
  categorySlug?: string;
}

@Injectable()
export class ProductPageDataLoader {
  constructor(
    private readonly productsService: ProductsService,
    private readonly campaignsService: CampaignsService,
    private readonly navigationService: AdminNavigationService,
    private readonly configService: ConfigService,
  ) {}

  async load(
    tenantId: number,
    tenantDomain: string,
    options: ProductPageLoadOptions,
  ): Promise<ProductPageData> {
    const productRecord = await this.resolveProduct(options);
    const product = productRecord as Record<string, unknown>;
    const productSlug = String(product.slug ?? options.slug ?? product.id ?? '');
    const categorySlug = resolveCategorySlug(product, options.categorySlug);
    const brandSlug = resolveBrandSlug(product);

    const store = tenantLocalStorage.getStore();
    const currencyCode = normalizeCurrencyCode(store?.currencyCode);
    const currencySymbol = getCurrencyDefinition(currencyCode).symbol;
    const enabledFeatures = store?.enabledFeatureSlugs ?? [];
    const campaignsEnabled = isTenantFeatureEnabled('campaigns');
    const discountsEnabled = isTenantFeatureEnabled('discounts');

    const assetsBaseUrl = this.configService.get<string>(
      'STOREFRONT_ASSETS_BASE_URL',
      'http://localhost:8080',
    );
    const apiBaseUrl = this.configService.get<string>(
      'STOREFRONT_API_BASE_URL',
      `http://localhost:${this.configService.get<number>('PORT', 3000)}`,
    );

    const variants = activeVariants(product);
    const selectedVariant = pickDefaultVariant(variants);
    const selectedVariantId = selectedVariant ? Number(selectedVariant.id) : null;
    const galleryUrls = resolveGalleryUrls(product, assetsBaseUrl, apiBaseUrl);

    const categoryId = Number(product.categoryId ?? product.category_id ?? 0) || undefined;
    const brandId = Number(product.brandId ?? product.brand_id ?? 0) || undefined;
    const productId = Number(product.id ?? 0);

    const [navigation, campaignsResult, relatedRaw] = await Promise.all([
      this.navigationService.getNavigation(tenantId),
      campaignsEnabled
        ? this.campaignsService.findActiveForStorefront(
            {},
            buildParsedQuery({ pageSize: 100 }),
          )
        : Promise.resolve({ data: [] as unknown[], pagination: null }),
      this.loadRelatedProducts(productId, categoryId, brandId),
    ]);

    const rawCampaigns = sortStorefrontCampaigns(
      (campaignsResult.data ?? []) as Array<Record<string, unknown>>,
    );

    const defaultPricing = mapVariantPricing(
      selectedVariant,
      product,
      currencyCode,
      discountsEnabled,
    );
    const productCampaign = campaignsEnabled
      ? findBestCheckoutCampaignForProduct(product, rawCampaigns, defaultPricing.finalPrice)
      : null;

    const relatedProducts = relatedRaw.map((row) =>
      mapRelatedProductCard(row, currencyCode, assetsBaseUrl, apiBaseUrl, discountsEnabled),
    );

    const displayTitle = String(
      selectedVariant?.displayName ?? selectedVariant?.display_name ?? product.name ?? productSlug,
    );

    const tenantSettings = { currencyCode, currencySymbol };
    const listingContext = {
      primary: 'product' as const,
      productSlug,
      categorySlug,
      selectedVariantId,
      sku: selectedVariant?.sku ? String(selectedVariant.sku) : '',
    };

    const seo = {
      title: `${displayTitle} — StoreFront`,
      description: product.description
        ? String(product.description).slice(0, 160)
        : `${displayTitle} — ${tenantDomain}`,
    };

    return {
      seo,
      tenantSettings,
      enabledFeatures,
      navigation,
      productSlug,
      categorySlug,
      brandSlug,
      product,
      relatedProducts,
      productCampaign,
      campaigns: rawCampaigns,
      selectedVariantId,
      galleryUrls,
      assetsBaseUrl,
      apiBaseUrl,
      discountsEnabled,
      bootstrap: {
        page: 'product',
        preRendered: true,
        productSlug,
        categorySlug,
        enabledFeatures,
        tenantSettings,
        navigation,
        product,
        relatedProducts: relatedRaw,
        campaigns: rawCampaigns,
        productCampaign,
        listingContext,
      },
    };
  }

  private async resolveProduct(options: ProductPageLoadOptions): Promise<Record<string, unknown>> {
    if (options.legacyId) {
      return this.productsService.findOne(Number(options.legacyId)) as Promise<Record<string, unknown>>;
    }

    const slug = String(options.slug ?? '').trim();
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

  private async loadRelatedProducts(
    productId: number,
    categoryId: number | undefined,
    brandId: number | undefined,
  ): Promise<Array<Record<string, unknown>>> {
    let related: Array<Record<string, unknown>> = [];

    if (categoryId) {
      const categoryResult = await this.productsService.findAll(
        { purchasable: true },
        buildRelatedProductsParsedQuery({ categoryId }, RELATED_PAGE_SIZE),
      );
      related = ((categoryResult.data ?? []) as Array<Record<string, unknown>>)
        .filter((row) => Number(row.id) !== productId);
    }

    if (related.length < 4 && brandId) {
      const brandResult = await this.productsService.findAll(
        { purchasable: true },
        buildRelatedProductsParsedQuery({ brandId }, RELATED_PAGE_SIZE),
      );
      const brandRelated = ((brandResult.data ?? []) as Array<Record<string, unknown>>)
        .filter(
          (row) =>
            Number(row.id) !== productId
            && !related.some((existing) => Number(existing.id) === Number(row.id)),
        );
      related = [...related, ...brandRelated].slice(0, RELATED_PAGE_SIZE);
    }

    return related;
  }
}
