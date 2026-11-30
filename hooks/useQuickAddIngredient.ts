import { useQueryClient } from "@tanstack/react-query";
import type { Dispatch, SetStateAction } from "react";

import { createIngredient, type Ingredient } from "../apis/ingredients";
import type { IngredientFormState } from "../components/IngredientModal";
import { getActiveTranslations } from "../i18n";
import { normalizeIngredientPayload } from "../lib/ingredientForm";
import { normalizeName } from "../lib/normalizeName";
import { showApiError } from "../lib/toast";
import { ingredientKeys } from "./queries/useIngredients";

type UseQuickAddIngredientArgs = {
  ingredients: Ingredient[];
  setIngredients?: Dispatch<SetStateAction<Ingredient[]>>;
  createForm: IngredientFormState;
  setSubmitting: (value: boolean) => void;
  resetCreateSheet: () => void;
  setSearchText: (value: string) => void;
  /** Screen-specific follow-up: push the ingredient into pantry or the cart. */
  onAddToInventory: (ingredient: Ingredient) => Promise<void>;
};

/**
 * Shared "create ingredient from the quick-add sheet" flow.
 *
 * `PantryScreen` and `ShoppingListScreen` both re-implemented: the empty-name
 * guard, create, optimistic insert, sheet reset and the duplicate-name
 * fallback that reuses an existing ingredient instead of failing.
 */
export function useQuickAddIngredient({
  ingredients,
  setIngredients,
  createForm,
  setSubmitting,
  resetCreateSheet,
  setSearchText,
  onAddToInventory,
}: UseQuickAddIngredientArgs) {
  const queryClient = useQueryClient();
  const handleSubmitCreateIngredient = async () => {
    if (!createForm.name.trim()) {
      return;
    }

    setSubmitting(true);

    try {
      const payload = normalizeIngredientPayload(createForm);
      const createdIngredient = await createIngredient(payload);

      setIngredients?.((currentIngredients) => [
        createdIngredient,
        ...currentIngredients.filter(
          (ingredient) => ingredient.id !== createdIngredient.id,
        ),
      ]);
      void queryClient.invalidateQueries({ queryKey: ingredientKeys.all });
      setSearchText("");
      resetCreateSheet();
      await onAddToInventory(createdIngredient);
    } catch (error) {
      const existingIngredient = ingredients.find(
        (ingredient) =>
          normalizeName(ingredient.name) === normalizeName(createForm.name),
      );

      if (existingIngredient) {
        setSearchText("");
        resetCreateSheet();
        await onAddToInventory(existingIngredient);
        return;
      }

      showApiError(error, getActiveTranslations().common.errors.requestFailed);
    } finally {
      setSubmitting(false);
    }
  };

  return { handleSubmitCreateIngredient };
}
