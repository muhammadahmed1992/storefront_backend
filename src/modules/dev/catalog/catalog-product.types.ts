export type CatalogProductSource = 'catalog' | 'generated';

/** Normalized product definition extracted from a vendor catalog. */
export interface CatalogProduct {
  brandName: string;
  name: string;
  shortDescription: string;
  longDescription: string;
  category: string;
  categoryPath: string[];
  brand: string;
  ingredients: string[];
  directions: string[];
  warnings: string[];
  benefits: string[];
  images: string[];
  tags: string[];
  applicationArea?: string;
  additionalInfo: string[];
  source: CatalogProductSource;
  catalogIndex?: number;
}

export interface GenerateProductsResult {
  requested: number;
  created: number;
  variantsCreated: number;
  skipped: number;
}
