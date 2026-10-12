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
  typeof value === "string" &&
  (UNIT_LIST as readonly string[]).includes(value);
