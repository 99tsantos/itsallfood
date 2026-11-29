import { z } from "zod";

// String in the DB, enum in validation (same pattern as UNIT_LIST) — widening
// is adding one value here. Money is stored as integer minor units everywhere.
export const CURRENCY_LIST = ["EUR", "USD"] as const;

export type CurrencyCode = (typeof CURRENCY_LIST)[number];

export const currencySchema = z.enum(CURRENCY_LIST);

// Money columns are Postgres INTEGER; anything above this would fail the
// insert with a 500 instead of a readable 400.
export const MAX_MINOR = 2_147_483_647;
