import { useState } from "react";

import type { IngredientFormState } from "../components/IngredientModal";
import { emptyIngredientForm } from "../lib/ingredientForm";

export function useIngredientCreateSheet() {
  const [createForm, setCreateForm] =
    useState<IngredientFormState>(emptyIngredientForm);
  const [createSheetOpen, setCreateSheetOpen] = useState(false);
  const [submittingIngredient, setSubmittingIngredient] = useState(false);

  const resetCreateSheet = () => {
    setCreateSheetOpen(false);
    setCreateForm(emptyIngredientForm);
  };

  const openCreateSheet = (ingredientName: string) => {
    setCreateForm({
      ...emptyIngredientForm,
      name: ingredientName.trim(),
    });
    setCreateSheetOpen(true);
  };

  return {
    createForm,
    setCreateForm,
    createSheetOpen,
    submittingIngredient,
    setSubmittingIngredient,
    resetCreateSheet,
    openCreateSheet,
  };
}
