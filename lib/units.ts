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

export const formatEntryQuantity = (
  quantity: number | null | undefined,
  unit: string | null | undefined,
  labels: { qb: string; times: string },
): string => {
  if (quantity == null && !unit) return labels.qb;
  if (quantity != null && !unit) return `${quantity}${labels.times}`;
  if (quantity != null && unit) return `${quantity} ${unit}`;
  return unit ?? labels.qb;
};
