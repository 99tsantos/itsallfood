// Money is integer minor units (e.g. cents) everywhere — the DB stores
// priceMinor/amountMinor, and major-unit values only exist at the UI edge.
// Exponent lookup is a table, not code: adding a currency column there is the
// whole change (see TODO backlog "more currencies").

export const CURRENCY_LIST = ["EUR", "USD"] as const;

export type CurrencyCode = (typeof CURRENCY_LIST)[number];

type CurrencyExponent = 0 | 1 | 2 | 3;

// ISO 4217 minor-unit exponents. Extending to more currencies later means
// appending table entries, not touching conversion logic.
const CURRENCY_EXPONENTS: Record<string, CurrencyExponent> = {
  // Zero-decimal
  JPY: 0,
  ISK: 0,
  TWD: 0,
  CLP: 0,
  KRW: 0,
  VND: 0,
  // Two-decimal (the common case)
  EUR: 2,
  USD: 2,
  // Three-decimal
  KWD: 3,
  BHD: 3,
  JOD: 3,
};

// Unknown currencies are treated as the 2-decimal default; the constants
// CURRENCY_LIST above define what the app actually allows today.
export const currencyExponent = (currency: string): CurrencyExponent =>
  CURRENCY_EXPONENTS[currency] ?? 2;

export const minorFromMajor = (major: number, currency: string): number =>
  Math.round(major * 10 ** currencyExponent(currency));

export const majorFromMinor = (minor: number, currency: string): number =>
  minor / 10 ** currencyExponent(currency);

// `locale` is the app language's (t.locale), not the device's, so "2,49 €"
// vs "€2.49" follows the language picked in Settings, like dates do.
export const formatMoney = (
  minor: number,
  currency: string,
  locale: string,
): string =>
  new Intl.NumberFormat(locale, {
    style: "currency",
    currency,
  }).format(majorFromMinor(minor, currency));
