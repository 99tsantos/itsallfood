import { z } from "zod";
import { UNIT_LIST } from "./units.js";

export const unitSchema = z.enum(UNIT_LIST).nullish();
export const noteSchema = z.string().trim().max(80).nullish();

// Upper bound for any pantry / list / recipe quantity. Far above real use, but
// keeps "10000000 kg" from flowing into estimates as nonsense.
export const MAX_QUANTITY = 100_000;
export const quantitySchema = z.number().positive().max(MAX_QUANTITY).nullish();

export const entryQuantityUnitRefine = (value: {
  quantity?: number | null;
  unit?: string | null;
}) => {
  if (value.unit != null && value.quantity == null) return false;
  return true;
};

export const normalizeNote = (
  note: string | null | undefined,
): string | null | undefined => {
  if (note === undefined) return undefined;
  if (note === null) return null;
  const trimmed = note.trim();
  return trimmed ? trimmed : null;
};
