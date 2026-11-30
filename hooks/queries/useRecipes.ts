import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import {
  addIngredientToRecipe,
  createRecipe,
  deleteRecipe,
  deleteRecipeIngredient,
  fetchRecipeDraft,
  getRecipeById,
  getRecipes,
  logCook,
  parseRecipeDraft,
  updateRecipe,
  updateRecipeIngredient,
} from "../../apis/recipes";

export const recipeKeys = {
  all: ["recipes"] as const,
  detail: (id: string) => ["recipes", id] as const,
};

export function useRecipesQuery() {
  return useQuery({
    queryKey: recipeKeys.all,
    queryFn: getRecipes,
  });
}

export function useRecipeQuery(id: string) {
  return useQuery({
    queryKey: recipeKeys.detail(id),
    queryFn: () => getRecipeById(id),
    enabled: Boolean(id),
  });
}

export function useCreateRecipe() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: createRecipe,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: recipeKeys.all });
    },
  });
}

export function useUpdateRecipe() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      payload,
    }: {
      id: string;
      payload: Parameters<typeof updateRecipe>[1];
    }) => updateRecipe(id, payload),
    onSuccess: (_data, variables) => {
      void queryClient.invalidateQueries({ queryKey: recipeKeys.all });
      void queryClient.invalidateQueries({
        queryKey: recipeKeys.detail(variables.id),
      });
    },
  });
}

export function useDeleteRecipe() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: deleteRecipe,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: recipeKeys.all });
    },
  });
}

export function useLogCook() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: logCook,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: recipeKeys.all });
    },
  });
}

export function useAddRecipeIngredient() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      recipeId,
      payload,
    }: {
      recipeId: string;
      payload: Parameters<typeof addIngredientToRecipe>[1];
    }) => addIngredientToRecipe(recipeId, payload),
    onSuccess: (_data, variables) => {
      void queryClient.invalidateQueries({ queryKey: recipeKeys.all });
      void queryClient.invalidateQueries({
        queryKey: recipeKeys.detail(variables.recipeId),
      });
    },
  });
}

export function useUpdateRecipeIngredient() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      payload,
    }: {
      id: string;
      payload: Parameters<typeof updateRecipeIngredient>[1];
    }) => updateRecipeIngredient(id, payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: recipeKeys.all });
    },
  });
}

export function useDeleteRecipeIngredient() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: deleteRecipeIngredient,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: recipeKeys.all });
    },
  });
}

// Import helpers: parse/fetch only produce drafts (no cache to invalidate;
// the confirm flow's useCreateRecipe invalidates the recipe list itself).
export function useParseRecipeDraft() {
  return useMutation({
    meta: { handlesOwnError: true },
    mutationFn: (text: string) => parseRecipeDraft(text),
  });
}

export function useImportRecipeFromUrl() {
  return useMutation({
    meta: { handlesOwnError: true },
    mutationFn: (url: string) => fetchRecipeDraft(url),
  });
}
