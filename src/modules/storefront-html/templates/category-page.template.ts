import { Injectable } from '@nestjs/common';
import { escapeHtml } from '@Common/utils/escape-html.util';
import { categoryListingPath } from '../utils/storefront-path.util';
import { CategoryPageData } from '../page-data/category-page-data.types';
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
export class CategoryPageTemplate {
  render(data: CategoryPageData): string {
    return renderListingPageShell({
      seo: data.seo,
      assetsBaseUrl: data.assetsBaseUrl,
      apiBaseUrl: data.apiBaseUrl,
      bootstrap: data.bootstrap,
      outletAttributes: `data-storefront-ssr="category" data-category-slug="${escapeHtml(data.categorySlug)}"`,
      outletContent: this.renderOutlet(data),
    });
  }

  private renderOutlet(data: CategoryPageData): string {
    const breadcrumbs = renderListingBreadcrumbSection(`
      <li><a href="/" data-spa>Home</a></li>
      <li>/</li>
      <li><a href="/categories" data-spa>Categories</a></li>
      <li>/</li>
      <li>${escapeHtml(data.categoryName)}</li>`);

    return `
${breadcrumbs}
${renderListingTitleSection(data.categoryName, data.categoryDescription)}
${this.renderListing(data)}`;
  }

  private renderListing(data: CategoryPageData): string {
    const categoryLinks = data.filterCategories
      .map((c) => renderListingFilterLink(c.href, c.name, c.active))
      .join('');

    const brandLinks = data.filterBrands.map((b) => {
      const href = `${categoryListingPath(data.categorySlug)}?brand=${encodeURIComponent(b.slug)}`;
      return renderListingFilterLink(href, b.name);
    }).join('');

    return renderListingSection({
      filtersHtml: renderListingSidebarFilters({ categoryLinksHtml: categoryLinks, brandLinksHtml: brandLinks }),
      campaignBannerHtml: renderListingCampaignBanner(data.listingCampaign),
      resultsCountLabel: buildListingResultsCountLabel(data.pagination, data.products.length),
      productGridHtml: renderListingProductGrid(data.products),
      paginationHtml: renderListingPagination(data.pagination, categoryListingPath(data.categorySlug)),
    });
  }
}
