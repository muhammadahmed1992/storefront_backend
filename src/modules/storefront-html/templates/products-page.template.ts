import { Injectable } from '@nestjs/common';
import { ProductsPageData } from '../page-data/products-page-data.types';
import {
  buildListingResultsCountLabel,
  renderListingBreadcrumbSection,
  renderListingFilterLink,
  renderListingPageShell,
  renderListingPagination,
  renderListingProductGrid,
  renderListingSection,
  renderListingSidebarFilters,
  renderListingTitleSection,
} from './listing-page.template.helpers';

@Injectable()
export class ProductsPageTemplate {
  render(data: ProductsPageData): string {
    return renderListingPageShell({
      seo: data.seo,
      assetsBaseUrl: data.assetsBaseUrl,
      apiBaseUrl: data.apiBaseUrl,
      bootstrap: data.bootstrap,
      outletAttributes: 'data-storefront-ssr="products"',
      outletContent: this.renderOutlet(data),
    });
  }

  private renderOutlet(data: ProductsPageData): string {
    const breadcrumbs = renderListingBreadcrumbSection(`
      <li><a href="/" data-spa>Home</a></li>
      <li>/</li>
      <li>All Products</li>`);

    return `
${breadcrumbs}
${renderListingTitleSection('All Products')}
${this.renderListing(data)}`;
  }

  private renderListing(data: ProductsPageData): string {
    const categoryLinks = data.filterCategories
      .map((c) => renderListingFilterLink(c.href, c.name))
      .join('');

    const brandLinks = data.filterBrands
      .map((b) => renderListingFilterLink(b.href, b.name))
      .join('');

    return renderListingSection({
      filtersHtml: renderListingSidebarFilters({
        categoryLinksHtml: categoryLinks,
        brandLinksHtml: brandLinks,
        allProductsActive: true,
      }),
      campaignBannerHtml: '',
      resultsCountLabel: buildListingResultsCountLabel(data.pagination, data.products.length),
      productGridHtml: renderListingProductGrid(data.products),
      paginationHtml: renderListingPagination(data.pagination, '/products'),
    });
  }
}
