import {
  type QueryClient,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";

import {
  createIngredient,
  deleteIngredient,
  deletePrice,
  getIngredientById,
  getIngredientPrices,
  getIngredientPricesCurrent,
  getIngredients,
  logPrice,
  type PriceObservationInput,
  updateIngredient,
} from "../../apis/ingredients";
import { expenseKeys } from "./useExpenses";
import { ingredientStatsKeys } from "./useIngredientStats";
import { pantryKeys } from "./usePantry";
import { recipeKeys } from "./useRecipes";
import { shoppingListKeys } from "./useShoppingLists";

export const ingredientKeys = {
  all: ["ingredients"] as const,
  detail: (id: string) => ["ingredients", id] as const,
  prices: (ingredientId: string) =>
    ["ingredient-prices", ingredientId] as const,
  current: (ingredientId: string) =>
    ["ingredient-prices-current", ingredientId] as const,
  // Every ingredient's price caches (rows embed the store name).
  allPrices: ["ingredient-prices"] as const,
  allCurrent: ["ingredient-prices-current"] as const,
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
    meta: { handlesOwnError: true },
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
    // Callers show the message: a rename to a taken name is a 409 with its
    // own copy (ingredientExists).
    meta: { handlesOwnError: true },
    onSuccess: (_data, variables) => {
      void queryClient.invalidateQueries({ queryKey: ingredientKeys.all });
      void queryClient.invalidateQueries({
        queryKey: ingredientKeys.detail(variables.id),
      });
      // Pantry, list, ledger and recipe rows embed the ingredient's name.
      void queryClient.invalidateQueries({ queryKey: pantryKeys.all });
      void queryClient.invalidateQueries({ queryKey: shoppingListKeys.all });
      void queryClient.invalidateQueries({ queryKey: expenseKeys.all });
      void queryClient.invalidateQueries({ queryKey: recipeKeys.all });
    },
  });
}

export function useDeleteIngredient() {
  const queryClient = useQueryClient();
  return useMutation({
    meta: { handlesOwnError: true },
    mutationFn: deleteIngredient,
    onSuccess: (_data, id) => {
      // Drop the deleted ingredient's own caches instead of refetching a 404.
      queryClient.removeQueries({
        queryKey: ingredientKeys.detail(id),
        exact: true,
      });
      queryClient.removeQueries({ queryKey: ingredientKeys.prices(id) });
      queryClient.removeQueries({ queryKey: ingredientKeys.current(id) });
      // The delete also removes the ingredient's pantry and list rows, and
      // unlinks its expenses (the ledger shows the name through that link).
      void queryClient.invalidateQueries({
        queryKey: ingredientKeys.all,
        exact: true,
      });
      void queryClient.invalidateQueries({ queryKey: pantryKeys.all });
      void queryClient.invalidateQueries({ queryKey: shoppingListKeys.all });
      void queryClient.invalidateQueries({ queryKey: expenseKeys.all });
      void queryClient.invalidateQueries({ queryKey: ingredientStatsKeys.all });
    },
  });
}

// Only this ingredient's caches: the catalog list carries no prices, and a
// prefix invalidation would refetch every cached detail too.
function invalidatePriceReaders(
  queryClient: QueryClient,
  ingredientId: string,
) {
  void queryClient.invalidateQueries({
    queryKey: ingredientKeys.detail(ingredientId),
    exact: true,
  });
  void queryClient.invalidateQueries({
    queryKey: ingredientKeys.prices(ingredientId),
  });
  void queryClient.invalidateQueries({
    queryKey: ingredientKeys.current(ingredientId),
  });
  // Shopping-list estimates and the Products row price derive from these
  // observations.
  void queryClient.invalidateQueries({ queryKey: shoppingListKeys.all });
  void queryClient.invalidateQueries({ queryKey: ingredientStatsKeys.all });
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
    onSuccess: (_data, variables) =>
      invalidatePriceReaders(queryClient, variables.ingredientId),
  });
}

export function useDeletePrice() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      ingredientId,
      priceId,
    }: {
      ingredientId: string;
      priceId: string;
    }) => deletePrice(ingredientId, priceId),
    onSuccess: (_data, variables) =>
      invalidatePriceReaders(queryClient, variables.ingredientId),
  });
}
