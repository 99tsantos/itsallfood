import { useEffect, useRef, useState } from "react";
import { Animated } from "react-native";

import type { IngredientFormState } from "../components/IngredientModal";
import { emptyIngredientForm } from "../lib/ingredientForm";

export function useIngredientCreateSheet() {
  const [createForm, setCreateForm] =
    useState<IngredientFormState>(emptyIngredientForm);
  const [createSheetOpen, setCreateSheetOpen] = useState(false);
  const [submittingIngredient, setSubmittingIngredient] = useState(false);
  const createSheetTranslateY = useRef(new Animated.Value(360)).current;

  useEffect(() => {
    if (!createSheetOpen) {
      Animated.spring(createSheetTranslateY, {
        toValue: 360,
        useNativeDriver: true,
        tension: 80,
        friction: 12,
      }).start();
      return;
    }

    createSheetTranslateY.setValue(360);
    Animated.spring(createSheetTranslateY, {
      toValue: 0,
      useNativeDriver: true,
      tension: 80,
      friction: 12,
    }).start();
  }, [createSheetOpen, createSheetTranslateY]);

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
    createSheetTranslateY,
    resetCreateSheet,
    openCreateSheet,
  };
}
