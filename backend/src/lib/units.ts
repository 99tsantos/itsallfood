export const UNIT_LIST = [
  "g",
  "kg",
  "ml",
  "L",
  "tsp",
  "tbsp",
  "pc",
  "slice",
  "pack",
  "box",
  "bottle",
  "can",
] as const;

export type Unit = (typeof UNIT_LIST)[number];

export const isKnownUnit = (value: unknown): value is Unit =>
  typeof value === "string" && (UNIT_LIST as readonly string[]).includes(value);

// Only mass and volume convert, and only within their own family (no
// density guesses). Every other unit — including tsp/tbsp, which are never
// purchase sizes — only matches itself. Same families as the price chart's
// per-unit series (lib/priceHistory.ts on the app side).
const BASE_FACTORS: Record<string, { family: string; factor: number }> = {
  g: { family: "mass", factor: 1 },
  kg: { family: "mass", factor: 1000 },
  ml: { family: "volume", factor: 1 },
  L: { family: "volume", factor: 1000 },
};

export const toBaseQuantity = (
  quantity: number,
  unit: string,
): { family: string; amount: number } => {
  const base = BASE_FACTORS[unit];
  return base
    ? { family: base.family, amount: quantity * base.factor }
    : { family: unit, amount: quantity };
};

// Units where "2 can" means buying the priced thing twice even when the
// observation has no pack size recorded.
export const PURCHASE_UNITS: ReadonlySet<string> = new Set([
  "pack",
  "box",
  "bottle",
  "can",
]);
