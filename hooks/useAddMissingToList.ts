import { useState } from "react";

import type { MissingListAmount } from "../components/MissingIngredientsSheet";
import { useAddShoppingListEntry } from "./queries/useShoppingLists";

/**
 * Adds a recipe's chosen missing ingredients to the shopping list, one row
 * at a time. Resolves true when every row landed.
 */
export function useAddMissingToList(shoppingListId: string | null) {
  const addEntryMutation = useAddShoppingListEntry();
  const [saving, setSaving] = useState(false);

  const addMissing = async (amounts: MissingListAmount[]) => {
    if (!shoppingListId || amounts.length === 0) return false;

    setSaving(true);
    try {
      // Sequential so a partial failure leaves earlier entries added; the list
      // refresh then only re-offers what's still missing.
      for (const amount of amounts) {
        await addEntryMutation.mutateAsync({ shoppingListId, ...amount });
      }
      return true;
    } catch {
      // Reported by the global mutation toast (lib/queryClient.ts).
      return false;
    } finally {
      setSaving(false);
    }
  };

  return { addMissing, saving };
}
