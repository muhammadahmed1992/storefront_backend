import {
  getCurrencyDefinition,
  normalizeCurrencyCode,
} from '@Common/constants/currency.constants';

export function formatStorefrontMoney(amount: number, currencyCode: string): string {
  const code = normalizeCurrencyCode(currencyCode);
  const symbol = getCurrencyDefinition(code).symbol;
  const formatted = new Intl.NumberFormat('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Number(amount || 0));
  return `${symbol}${formatted}`;
}
