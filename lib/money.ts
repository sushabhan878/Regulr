/**
 * Money is always an integer in the currency's smallest unit (paise, cents).
 * These helpers are the only place that knows about the decimal point.
 */

export const toMinor = (major: number | string): number => {
  const n = typeof major === 'string' ? Number(major) : major;
  if (!Number.isFinite(n)) return 0;
  return Math.round(n * 100);
};

export const toMajor = (minor: number): number => minor / 100;

const SYMBOLS: Record<string, string> = {
  INR: '₹',
  USD: '$',
  EUR: '€',
  GBP: '£',
  AED: 'AED ',
};

export const currencySymbol = (currency = 'INR') =>
  SYMBOLS[currency] ?? `${currency} `;

/** 24900 -> "₹249" ; 24950 -> "₹249.50" */
export function formatMoney(minor: number, currency = 'INR'): string {
  const sym = currencySymbol(currency);
  const major = minor / 100;
  const hasCents = minor % 100 !== 0;
  return `${sym}${major.toLocaleString('en-IN', {
    minimumFractionDigits: hasCents ? 2 : 0,
    maximumFractionDigits: 2,
  })}`;
}

/** Tax on a post-discount amount. percent is an integer like 5. */
export const taxOn = (amountMinor: number, percent: number): number =>
  Math.round((amountMinor * percent) / 100);
