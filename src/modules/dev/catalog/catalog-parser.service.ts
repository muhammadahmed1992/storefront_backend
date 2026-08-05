import { join } from 'path';
import { mapRawJsonEntryToCatalogProduct, RawCatalogJsonEntry } from './json-catalog.mapper';
import { CatalogProduct } from './catalog-product.types';
import { CatalogExtractionError } from './catalog-extraction.error';
import { CatalogParser } from './catalog-parser.interface';

const PDF_MAGIC = '%PDF';

export class CatalogParserService implements CatalogParser {
  private cachedCatalog: CatalogProduct[] | null = null;

  /** Load the default Pharmaceris JSON catalog from the workspace. */
  async loadDefaultCatalog(): Promise<CatalogProduct[]> {
    if (this.cachedCatalog) {
      return this.cachedCatalog;
    }

    const catalogPath =
      process.env.CATALOG_JSON_PATH?.trim() ||
      join(process.cwd(), '..', 'product-data.json');

    const { readFile } = await import('fs/promises');
    let raw: string;
    try {
      raw = await readFile(catalogPath, 'utf8');
    } catch (error) {
      throw new CatalogExtractionError(
        `Unable to read catalog file at "${catalogPath}". Set CATALOG_JSON_PATH or place product-data.json at the repository root.`,
        'json',
        error,
      );
    }

    this.cachedCatalog = await this.parseJson(raw);
    return this.cachedCatalog;
  }

  async parseJson(source: string | Buffer): Promise<CatalogProduct[]> {
    const text = typeof source === 'string' ? source : source.toString('utf8');
    let parsed: unknown;
    try {
      parsed = JSON.parse(text);
    } catch (error) {
      throw new CatalogExtractionError(
        'Catalog JSON is malformed and cannot be parsed.',
        'json',
        error,
      );
    }

    if (!Array.isArray(parsed)) {
      throw new CatalogExtractionError(
        'Catalog JSON must be an array of product objects.',
        'json',
      );
    }

    if (parsed.length === 0) {
      throw new CatalogExtractionError(
        'Catalog JSON contains no products.',
        'json',
      );
    }

    return parsed.map((entry, index) =>
      mapRawJsonEntryToCatalogProduct(entry as RawCatalogJsonEntry, index),
    );
  }

  async parsePdf(source: string | Buffer): Promise<CatalogProduct[]> {
    const buffer = typeof source === 'string' ? Buffer.from(source, 'binary') : source;
    if (!buffer.subarray(0, 4).toString('ascii').startsWith(PDF_MAGIC)) {
      throw new CatalogExtractionError(
        'The supplied file is not a valid PDF document.',
        'pdf',
      );
    }

    const textLayer = this.extractPdfTextLayer(buffer);
    if (!textLayer.trim()) {
      throw new CatalogExtractionError(
        'PDF appears to be image-only. Text extraction failed — OCR is required before catalog parsing. ' +
          'Convert the catalog to JSON/CSV or run OCR preprocessing first.',
        'pdf',
      );
    }

    throw new CatalogExtractionError(
      'PDF catalog parsing is not yet implemented for text-based PDFs. Export the catalog to JSON or CSV.',
      'pdf',
    );
  }

  async parseCsv(source: string | Buffer): Promise<CatalogProduct[]> {
    const text = (typeof source === 'string' ? source : source.toString('utf8')).trim();
    if (!text) {
      throw new CatalogExtractionError('CSV catalog source is empty.', 'csv');
    }

    throw new CatalogExtractionError(
      'CSV catalog parsing is not yet implemented. Use JSON format or extend CsvCatalogParser.',
      'csv',
    );
  }

  async parseExcel(source: string | Buffer): Promise<CatalogProduct[]> {
    const buffer = typeof source === 'string' ? Buffer.from(source) : source;
    if (!buffer.length) {
      throw new CatalogExtractionError('Excel catalog source is empty.', 'excel');
    }

    throw new CatalogExtractionError(
      'Excel catalog parsing is not yet implemented. Export the catalog to JSON or CSV.',
      'excel',
    );
  }

  /** Best-effort extraction of embedded text streams from a PDF buffer. */
  private extractPdfTextLayer(buffer: Buffer): string {
    const content = buffer.toString('latin1');
    const chunks: string[] = [];
    const streamRegex = /stream\r?\n([\s\S]*?)\r?\nendstream/g;
    let match: RegExpExecArray | null;
    while ((match = streamRegex.exec(content)) !== null) {
      const chunk = match[1] ?? '';
      const readable = chunk.replace(/[^\x20-\x7E\n\r\t]/g, ' ').replace(/\s+/g, ' ').trim();
      if (readable.length > 20) {
        chunks.push(readable);
      }
    }
    return chunks.join(' ');
  }
}

export { mapRawJsonEntryToCatalogProduct } from './json-catalog.mapper';
export type { RawCatalogJsonEntry } from './json-catalog.mapper';
