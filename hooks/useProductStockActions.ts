import type { TranslationDictionary } from "../i18n";
import { showSuccess } from "../lib/toast";
import { useCreatePantryEntry, usePantryQuery } from "./queries/usePantry";
import {
  useAddShoppingListEntry,
  useCurrentShoppingListQuery,
} from "./queries/useShoppingLists";

/**
 * "Add to list" / "Add to pantry" for one product, shared by the details
 * sheet and the full product page. Both add a presence row (no quantity);
 * failures reach the user through the global mutation toast.
 */
export function useProductStockActions(
  ingredientId: string | null,
  t: TranslationDictionary,
) {
  const { data: currentList } = useCurrentShoppingListQuery(
    t.shoppingList.defaultName,
  );
  const { data: pantry = [] } = usePantryQuery();
  const addToListMutation = useAddShoppingListEntry();
  const addToPantryMutation = useCreatePantryEntry();

  const inList = Boolean(
    ingredientId &&
      currentList?.entries.some((entry) => entry.ingredientId === ingredientId),
  );
  const inPantry = Boolean(
    ingredientId && pantry.some((entry) => entry.ingredientId === ingredientId),
  );

  const addToList = async () => {
    if (!ingredientId || !currentList) return;
    try {
      await addToListMutation.mutateAsync({
        shoppingListId: currentList.id,
        ingredientId,
      });
      showSuccess(t.shoppingList.addedToast);
    } catch {
      // Reported by the global mutation toast (lib/queryClient.ts).
    }
  };

  const addToPantry = async () => {
    if (!ingredientId) return;
    try {
      await addToPantryMutation.mutateAsync({ ingredientId });
      showSuccess(t.products.addedToPantry);
    } catch {
      // Reported by the global mutation toast (lib/queryClient.ts).
    }
  };

  return {
    inList,
    inPantry,
    listReady: Boolean(currentList),
    addingToList: addToListMutation.isPending,
    addingToPantry: addToPantryMutation.isPending,
    addToList,
    addToPantry,
  };
}

export type ProductStockActions = ReturnType<typeof useProductStockActions>;
