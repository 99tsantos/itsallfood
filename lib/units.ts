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

export const UNIT_GROUPS: Record<string, Record<string, number>> = {
  MASS: { g: 1, kg: 1000 },
  VOLUME: { ml: 1, tsp: 5, tbsp: 15, L: 1000 },
  COUNT: { pc: 1, slice: 1 },
  PACK: { pack: 1, box: 1, bottle: 1, can: 1 },
};

// Spoons bridge MASS and VOLUME with a water-density assumption (1ml ≈ 1g).
// Real densities vary (1 tbsp flour ≈ 8g, salt ≈ 18g), so this is an
// approximation for home cooking, not exact bookkeeping.
const SPOON_BASE: Record<string, number> = { tsp: 5, tbsp: 15 };

const isSpoon = (unit: string): boolean => unit in SPOON_BASE;

const isMassOrVolume = (group: string | undefined): boolean =>
  group === "MASS" || group === "VOLUME";

const unitToGroup = new Map<string, string>();
for (const [group, members] of Object.entries(UNIT_GROUPS)) {
  for (const unit of Object.keys(members)) {
    unitToGroup.set(unit, group);
  }
}

export const isKnownUnit = (value: unknown): value is Unit =>
  typeof value === "string" &&
  (UNIT_LIST as readonly string[]).includes(value);

export const toBase = (quantity: number, unit: string): number | null => {
  if (isSpoon(unit)) {
    return quantity * SPOON_BASE[unit];
  }
  const group = unitToGroup.get(unit);
  if (!group) return null;
  const factor = UNIT_GROUPS[group][unit];
  if (!factor) return null;
  return quantity * factor;
};

export const canDeduct = (
  pantryUnit: string | null | undefined,
  recipeUnit: string | null | undefined,
): boolean => {
  if (!pantryUnit || !recipeUnit) return false;
  const pantryGroup = unitToGroup.get(pantryUnit);
  const recipeGroup = unitToGroup.get(recipeUnit);
  if (pantryGroup && pantryGroup === recipeGroup) return true;
  // Spoons are generic: 1 tsp ≈ 5g ≈ 5ml, 1 tbsp ≈ 15g ≈ 15ml.
  if (isSpoon(pantryUnit) && isMassOrVolume(recipeGroup)) return true;
  if (isSpoon(recipeUnit) && isMassOrVolume(pantryGroup)) return true;
  return false;
};

export const formatEntryQuantity = (
  quantity: number | null | undefined,
  unit: string | null | undefined,
  labels: { qb: string; times: string },
): string => {
  if (quantity == null && !unit) return labels.qb;
  if (quantity != null && !unit) return `${quantity}${labels.times}`;
  if (quantity != null && unit) return `${quantity} ${unit}`;
  return labels.qb;
};
