import { useMemo } from "react";
import { type PantryEntry } from "../apis/pantry";
import { type ShoppingListEntry } from "../apis/shoppingLists";
import type { IngredientStatus } from "../apis/types";

export type { IngredientStatus };

export function useIngredientStatusMap(
  pantryEntries: PantryEntry[],
  shoppingListEntries: ShoppingListEntry[],
): Record<string, IngredientStatus> {
  return useMemo(() => {
    const statusMap = new Map<string, IngredientStatus>();

    pantryEntries.forEach((entry) => {
      const current = statusMap.get(entry.ingredientId) ?? {
        inPantry: false,
        inShoppingList: false,
      };
      statusMap.set(entry.ingredientId, { ...current, inPantry: true });
    });

    shoppingListEntries.forEach((entry) => {
      const current = statusMap.get(entry.ingredientId) ?? {
        inPantry: false,
        inShoppingList: false,
      };
      statusMap.set(entry.ingredientId, { ...current, inShoppingList: true });
    });

    return Object.fromEntries(statusMap);
  }, [pantryEntries, shoppingListEntries]);
}
