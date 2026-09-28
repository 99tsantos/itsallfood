import { useMemo } from "react";
import { type PantryEntry } from "../apis/pantry";
import { type CartEntry } from "../apis/cart";

type IngredientStatus = {
  inPantry: boolean;
  inCart: boolean;
};

export function useIngredientStatusMap(
  pantryEntries: PantryEntry[],
  cartEntries: CartEntry[],
): Record<string, IngredientStatus> {
  return useMemo(() => {
    const statusMap = new Map<string, IngredientStatus>();

    pantryEntries.forEach((entry) => {
      const current = statusMap.get(entry.ingredientId) ?? {
        inPantry: false,
        inCart: false,
      };
      statusMap.set(entry.ingredientId, { ...current, inPantry: true });
    });

    cartEntries.forEach((entry) => {
      const current = statusMap.get(entry.ingredientId) ?? {
        inPantry: false,
        inCart: false,
      };
      statusMap.set(entry.ingredientId, { ...current, inCart: true });
    });

    return Object.fromEntries(statusMap);
  }, [pantryEntries, cartEntries]);
}