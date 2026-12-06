import {
  type QueryClient,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";

import {
  createCategory,
  deleteCategory,
  getCategories,
  updateCategory,
} from "../../apis/categories";
import type { Category, CategoryType } from "../../apis/types";
import { ingredientKeys } from "./useIngredients";
import { pantryKeys } from "./usePantry";
import { recipeKeys } from "./useRecipes";
import { shoppingListKeys } from "./useShoppingLists";

export const categoryKeys = {
  all: ["categories"] as const,
  byType: (type?: CategoryType) => ["categories", type ?? "all"] as const,
};

// Ingredients, recipes, pantry rows and shopping-list rows embed the
// category name, so a rename or delete must refresh them too.
function invalidateCategoryReaders(queryClient: QueryClient) {
  void queryClient.invalidateQueries({ queryKey: categoryKeys.all });
  void queryClient.invalidateQueries({ queryKey: ingredientKeys.all });
  void queryClient.invalidateQueries({ queryKey: recipeKeys.all });
  void queryClient.invalidateQueries({ queryKey: pantryKeys.all });
  void queryClient.invalidateQueries({ queryKey: shoppingListKeys.all });
}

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
    onSuccess: (created) => {
      // Show it in open pickers now; the refetch below confirms the order.
      for (const key of [
        categoryKeys.byType(created.type),
        categoryKeys.byType(),
      ]) {
        queryClient.setQueryData<Category[]>(key, (current) =>
          current
            ? [...current, created].sort((a, b) => a.name.localeCompare(b.name))
            : current,
        );
      }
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
    onSuccess: () => invalidateCategoryReaders(queryClient),
  });
}

export function useDeleteCategory() {
  const queryClient = useQueryClient();
  return useMutation({
    meta: { handlesOwnError: true },
    mutationFn: deleteCategory,
    onSuccess: () => invalidateCategoryReaders(queryClient),
  });
}
