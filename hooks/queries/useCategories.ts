import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import {
  createCategory,
  deleteCategory,
  getCategories,
  updateCategory,
} from "../../apis/categories";
import type { CategoryType } from "../../apis/types";
import { ingredientKeys } from "./useIngredients";

export const categoryKeys = {
  all: ["categories"] as const,
  byType: (type?: CategoryType) => ["categories", type ?? "all"] as const,
};

export function useCategoriesQuery(type?: CategoryType) {
  return useQuery({
    queryKey: categoryKeys.byType(type),
    queryFn: () => getCategories(type),
  });
}

export function useCreateCategory() {
  const queryClient = useQueryClient();
  return useMutation({
    meta: { handlesOwnError: true },
    mutationFn: createCategory,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: categoryKeys.all });
    },
  });
}

export function useUpdateCategory() {
  const queryClient = useQueryClient();
  return useMutation({
    meta: { handlesOwnError: true },
    mutationFn: ({
      id,
      payload,
    }: {
      id: string;
      payload: Parameters<typeof updateCategory>[1];
    }) => updateCategory(id, payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: categoryKeys.all });
      // Products embed their category (name, isNonFood).
      void queryClient.invalidateQueries({ queryKey: ingredientKeys.all });
    },
  });
}

export function useDeleteCategory() {
  const queryClient = useQueryClient();
  return useMutation({
    meta: { handlesOwnError: true },
    mutationFn: deleteCategory,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: categoryKeys.all });
      // Its products fall back to "Uncategorised".
      void queryClient.invalidateQueries({ queryKey: ingredientKeys.all });
    },
  });
}
