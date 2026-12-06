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

// How much one tap of a +/− stepper changes an amount: "500 g" − 1 = "499 g"
// helps nobody. Counts and spoons step by one.
export const quantityStep = (unit: string | null | undefined): number => {
  switch (unit) {
    case "g":
    case "ml":
      return 100;
    case "kg":
    case "L":
      return 0.5;
    default:
      return 1;
  }
};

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
