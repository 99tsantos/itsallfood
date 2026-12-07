import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import {
  addIngredientToShoppingList,
  completeShoppingList,
  createShoppingList,
  deleteShoppingList,
  deleteShoppingListEntry,
  getCurrentShoppingList,
  getShoppingListEstimate,
  getShoppingLists,
  updateShoppingList,
  updateShoppingListEntry,
} from "../../apis/shoppingLists";
import { expenseKeys } from "./useExpenses";
import { ingredientStatsKeys } from "./useIngredientStats";
import { pantryKeys } from "./usePantry";

export const shoppingListKeys = {
  all: ["shopping-lists"] as const,
  current: ["shopping-lists", "current"] as const,
  estimate: (id: string) => ["shopping-lists", "estimate", id] as const,
};

export function useShoppingListsQuery() {
  return useQuery({
    queryKey: shoppingListKeys.all,
    queryFn: getShoppingLists,
  });
}

export function useCurrentShoppingListQuery(defaultName: string) {
  return useQuery({
    queryKey: [...shoppingListKeys.current, defaultName],
    queryFn: () => getCurrentShoppingList(defaultName),
  });
}

export function useShoppingListEstimate(id: string | null) {
  return useQuery({
    queryKey: shoppingListKeys.estimate(id ?? ""),
    queryFn: () => getShoppingListEstimate(id as string),
    enabled: Boolean(id),
  });
}

function invalidateShoppingLists(
  queryClient: ReturnType<typeof useQueryClient>,
) {
  void queryClient.invalidateQueries({ queryKey: shoppingListKeys.all });
}

export function useCreateShoppingList() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: createShoppingList,
    onSuccess: () => invalidateShoppingLists(queryClient),
  });
}

export function useUpdateShoppingList() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      payload,
    }: {
      id: string;
      payload: Parameters<typeof updateShoppingList>[1];
    }) => updateShoppingList(id, payload),
    onSuccess: () => invalidateShoppingLists(queryClient),
  });
}

export function useDeleteShoppingList() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: deleteShoppingList,
    onSuccess: () => {
      invalidateShoppingLists(queryClient);
      // A deleted finished trip no longer counts as a purchase.
      void queryClient.invalidateQueries({ queryKey: ingredientStatsKeys.all });
    },
  });
}

export function useCompleteShoppingList() {
  const queryClient = useQueryClient();
  return useMutation({
    meta: { handlesOwnError: true },
    mutationFn: completeShoppingList,
    onSuccess: () => {
      invalidateShoppingLists(queryClient);
      // Completion writes the trip's ESTIMATE row into the ledger and merges
      // the bought entries into the pantry.
      void queryClient.invalidateQueries({ queryKey: expenseKeys.all });
      void queryClient.invalidateQueries({ queryKey: pantryKeys.all });
      void queryClient.invalidateQueries({ queryKey: ingredientStatsKeys.all });
    },
  });
}

export function useAddShoppingListEntry() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: addIngredientToShoppingList,
    onSuccess: () => invalidateShoppingLists(queryClient),
  });
}

export function useUpdateShoppingListEntry() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      payload,
    }: {
      id: string;
      payload: Parameters<typeof updateShoppingListEntry>[1];
    }) => updateShoppingListEntry(id, payload),
    onSuccess: () => invalidateShoppingLists(queryClient),
  });
}

export function useDeleteShoppingListEntry() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: deleteShoppingListEntry,
    onSuccess: () => invalidateShoppingLists(queryClient),
  });
}
