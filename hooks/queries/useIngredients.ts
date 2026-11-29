import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import {
  createIngredient,
  deleteIngredient,
  getIngredientById,
  getIngredientPrices,
  getIngredientPricesCurrent,
  getIngredients,
  logPrice,
  type PriceObservationInput,
  updateIngredient,
} from "../../apis/ingredients";
import { pantryKeys } from "./usePantry";
import { shoppingListKeys } from "./useShoppingLists";

export const ingredientKeys = {
  all: ["ingredients"] as const,
  detail: (id: string) => ["ingredients", id] as const,
  prices: (ingredientId: string) =>
    ["ingredient-prices", ingredientId] as const,
  current: (ingredientId: string) =>
    ["ingredient-prices-current", ingredientId] as const,
};

export function useIngredientsQuery() {
  return useQuery({
    queryKey: ingredientKeys.all,
    queryFn: getIngredients,
  });
}

export function useIngredientQuery(id: string) {
  return useQuery({
    queryKey: ingredientKeys.detail(id),
    queryFn: () => getIngredientById(id),
    enabled: Boolean(id),
  });
}

export function useIngredientPricesQuery(ingredientId: string) {
  return useQuery({
    queryKey: ingredientKeys.prices(ingredientId),
    queryFn: () => getIngredientPrices(ingredientId),
    enabled: Boolean(ingredientId),
  });
}

export function useCurrentIngredientPricesQuery(ingredientId: string) {
  return useQuery({
    queryKey: ingredientKeys.current(ingredientId),
    queryFn: () => getIngredientPricesCurrent(ingredientId),
    enabled: Boolean(ingredientId),
  });
}

export function useCreateIngredient() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: createIngredient,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ingredientKeys.all });
    },
  });
}

export function useUpdateIngredient() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      payload,
    }: {
      id: string;
      payload: Parameters<typeof updateIngredient>[1];
    }) => updateIngredient(id, payload),
    onSuccess: (_data, variables) => {
      void queryClient.invalidateQueries({ queryKey: ingredientKeys.all });
      void queryClient.invalidateQueries({
        queryKey: ingredientKeys.detail(variables.id),
      });
    },
  });
}

export function useDeleteIngredient() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: deleteIngredient,
    onSuccess: () => {
      // The delete also removes the ingredient's pantry and list rows.
      void queryClient.invalidateQueries({ queryKey: ingredientKeys.all });
      void queryClient.invalidateQueries({ queryKey: pantryKeys.all });
      void queryClient.invalidateQueries({ queryKey: shoppingListKeys.all });
    },
  });
}

export function useLogPrice() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      ingredientId,
      observation,
    }: {
      ingredientId: string;
      observation: PriceObservationInput;
    }) => logPrice(ingredientId, observation),
    onSuccess: (_data, variables) => {
      void queryClient.invalidateQueries({ queryKey: ingredientKeys.all });
      void queryClient.invalidateQueries({
        queryKey: ingredientKeys.prices(variables.ingredientId),
      });
      void queryClient.invalidateQueries({
        queryKey: ingredientKeys.current(variables.ingredientId),
      });
      // Shopping-list estimates derive from these observations.
      void queryClient.invalidateQueries({ queryKey: shoppingListKeys.all });
    },
  });
}
