import { CatalogProduct } from './catalog-product.types';

export interface CatalogParser {
  parseJson(source: string | Buffer): Promise<CatalogProduct[]>;
  parsePdf(source: string | Buffer): Promise<CatalogProduct[]>;
  parseCsv(source: string | Buffer): Promise<CatalogProduct[]>;
  parseExcel(source: string | Buffer): Promise<CatalogProduct[]>;
}
