import { z } from "zod";

// String in the DB, enum in validation (same pattern as UNIT_LIST) — widening
// is adding one value here. Money is stored as integer minor units everywhere.
export const CURRENCY_LIST = ["EUR", "USD"] as const;

export type CurrencyCode = (typeof CURRENCY_LIST)[number];

export const currencySchema = z.enum(CURRENCY_LIST);
