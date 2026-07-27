export interface CurrencyDefinition {
  code: string;
  symbol: string;
  name: string;
}

/** Supported tenant currencies — no exchange rates or conversion. */
export const SUPPORTED_CURRENCIES: Record<string, CurrencyDefinition> = {
  PKR: { code: 'PKR', symbol: 'Rs.', name: 'Pakistani Rupee' },
  USD: { code: 'USD', symbol: '$', name: 'US Dollar' },
  EUR: { code: 'EUR', symbol: '€', name: 'Euro' },
  GBP: { code: 'GBP', symbol: '£', name: 'British Pound' },
  AED: { code: 'AED', symbol: 'AED ', name: 'UAE Dirham' },
  SAR: { code: 'SAR', symbol: 'SAR ', name: 'Saudi Riyal' },
};

export const DEFAULT_CURRENCY_CODE = 'PKR';

export const SUPPORTED_CURRENCY_CODES = Object.keys(SUPPORTED_CURRENCIES);

/** Maps currency.code → currency.id (seeded in migrations). */
export const CURRENCY_ID_BY_CODE: Record<string, number> = {
  PKR: 1,
  USD: 2,
  EUR: 3,
  GBP: 4,
  AED: 5,
  SAR: 6,
};

export function isSupportedCurrencyCode(code: string | null | undefined): boolean {
  if (!code) return false;
  return SUPPORTED_CURRENCY_CODES.includes(String(code).toUpperCase());
}

export function normalizeCurrencyCode(code: string | null | undefined): string {
  const normalized = String(code || DEFAULT_CURRENCY_CODE).toUpperCase();
  return isSupportedCurrencyCode(normalized) ? normalized : DEFAULT_CURRENCY_CODE;
}

export function resolveCurrencyId(code: string | null | undefined): number {
  const normalized = normalizeCurrencyCode(code);
  return CURRENCY_ID_BY_CODE[normalized] ?? CURRENCY_ID_BY_CODE[DEFAULT_CURRENCY_CODE];
}

export function getCurrencyDefinition(code: string | null | undefined): CurrencyDefinition {
  const normalized = normalizeCurrencyCode(code);
  return SUPPORTED_CURRENCIES[normalized];
}
