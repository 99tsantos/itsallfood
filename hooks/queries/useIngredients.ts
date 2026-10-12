import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import {
  createIngredient,
  deleteIngredient,
  getIngredientById,
  getIngredientPrices,
  getIngredients,
  updateIngredient,
  upsertIngredientPrice,
} from "../../apis/ingredients";

export const ingredientKeys = {
  all: ["ingredients"] as const,
  detail: (id: string) => ["ingredients", id] as const,
  prices: (ingredientId: string) =>
    ["ingredient-prices", ingredientId] as const,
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
      void queryClient.invalidateQueries({ queryKey: ingredientKeys.all });
    },
  });
}

export function useUpsertIngredientPrice() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      ingredientId,
      supermarketId,
      price,
    }: {
      ingredientId: string;
      supermarketId: string;
      price: number;
    }) => upsertIngredientPrice(ingredientId, supermarketId, price),
    onSuccess: (_data, variables) => {
      void queryClient.invalidateQueries({ queryKey: ingredientKeys.all });
      void queryClient.invalidateQueries({
        queryKey: ingredientKeys.prices(variables.ingredientId),
      });
    },
  });
}
