export interface HomePageSeo {
  title: string;
  description: string;
  canonicalUrl?: string;
  ogUrl?: string;
  ogTitle?: string;
  ogDescription?: string;
  ogImage?: string;
  jsonLd?: Record<string, unknown>;
}

export interface HomePageTenantSettings {
  currencyCode: string;
  currencySymbol: string;
}

export interface HomePageNavigation {
  items: unknown[];
  updatedAt: string | null;
}

export interface HomeFeaturedProductCard {
  id: number;
  name: string;
  href: string;
  imageUrl: string;
  price: number;
  priceFormatted: string;
  mrpFormatted: string | null;
  showDiscount: boolean;
  discountPercent: number;
  isPurchasable: boolean;
}

export interface HomeFeaturedCategoryCard {
  id: number;
  name: string;
  slug: string;
  href: string;
}

export interface HomeFeaturedCampaignCard {
  id: number;
  title: string;
  slug: string;
  href: string;
  imageUrl: string | null;
  description: string | null;
  discountLabel: string;
  validUntil: string | null;
}

/** Serializable payload embedded for SPA reuse (no second homepage fetch). */
export interface HomePageBootstrapPayload {
  page: 'home';
  preRendered: true;
  enabledFeatures: string[];
  tenantSettings: HomePageTenantSettings;
  navigation: HomePageNavigation;
  featuredProducts: unknown[];
  featuredCategories: unknown[];
  featuredCampaigns: unknown[];
}

export interface HomePageData {
  seo: HomePageSeo;
  tenantSettings: HomePageTenantSettings;
  enabledFeatures: string[];
  navigation: HomePageNavigation;
  featuredProducts: HomeFeaturedProductCard[];
  featuredCategories: HomeFeaturedCategoryCard[];
  featuredCampaigns: HomeFeaturedCampaignCard[];
  campaignsEnabled: boolean;
  bootstrap: HomePageBootstrapPayload;
  assetsBaseUrl: string;
  apiBaseUrl: string;
}
