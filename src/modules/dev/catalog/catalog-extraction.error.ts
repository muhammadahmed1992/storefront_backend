export class CatalogExtractionError extends Error {
  readonly extractionCause?: unknown;

  constructor(
    message: string,
    readonly format: 'pdf' | 'json' | 'csv' | 'excel',
    cause?: unknown,
  ) {
    super(message);
    this.name = 'CatalogExtractionError';
    this.extractionCause = cause;
  }
}
