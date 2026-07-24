import { Injectable } from '@nestjs/common';
import { escapeHtml } from '@Common/utils/escape-html.util';
import { brandListingPath } from '../utils/storefront-path.util';
import { BrandPageData } from '../page-data/brand-page-data.types';
import {
  buildListingResultsCountLabel,
  renderListingBreadcrumbSection,
  renderListingCampaignBanner,
  renderListingFilterLink,
  renderListingPageShell,
  renderListingPagination,
  renderListingProductGrid,
  renderListingSection,
  renderListingSidebarFilters,
  renderListingTitleSection,
} from './listing-page.template.helpers';

@Injectable()
export class BrandPageTemplate {
  render(data: BrandPageData): string {
    return renderListingPageShell({
      seo: data.seo,
      assetsBaseUrl: data.assetsBaseUrl,
      apiBaseUrl: data.apiBaseUrl,
      bootstrap: data.bootstrap,
      outletAttributes: `data-storefront-ssr="brand" data-brand-slug="${escapeHtml(data.brandSlug)}"`,
      outletContent: this.renderOutlet(data),
    });
  }

  private renderOutlet(data: BrandPageData): string {
    const breadcrumbs = renderListingBreadcrumbSection(`
      <li><a href="/" data-spa>Home</a></li>
      <li>/</li>
      <li><a href="/brands" data-spa>Brands</a></li>
      <li>/</li>
      <li>${escapeHtml(data.brandName)}</li>`);

    return `
${breadcrumbs}
${renderListingTitleSection(data.brandName, data.brandDescription)}
${this.renderListing(data)}`;
  }

  private renderListing(data: BrandPageData): string {
    const categoryLinks = data.filterCategories
      .map((c) => renderListingFilterLink(c.href, c.name))
      .join('');

    const brandLinks = data.filterBrands
      .map((b) => renderListingFilterLink(b.href, b.name, b.active))
      .join('');

    return renderListingSection({
      filtersHtml: renderListingSidebarFilters({ categoryLinksHtml: categoryLinks, brandLinksHtml: brandLinks }),
      campaignBannerHtml: renderListingCampaignBanner(data.listingCampaign),
      resultsCountLabel: buildListingResultsCountLabel(data.pagination, data.products.length),
      productGridHtml: renderListingProductGrid(data.products),
      paginationHtml: renderListingPagination(data.pagination, brandListingPath(data.brandSlug)),
    });
  }
}
