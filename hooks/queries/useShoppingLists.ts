import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ApiError } from "../../apis/client";
import {
  addIngredientToShoppingList,
  completeShoppingList,
  createShoppingList,
  deleteShoppingList,
  deleteShoppingListEntry,
  getCurrentShoppingList,
  getShoppingListEstimate,
  getShoppingLists,
  type ShoppingList,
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
    // 409: the list was finished on another device. Refetch so the screen
    // picks up the new current list instead of failing every add.
    onError: (error) => {
      if (error instanceof ApiError && error.status === 409) {
        invalidateShoppingLists(queryClient);
      }
    },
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
    // A tick shows at once: write `checked` into the cached current list,
    // roll back if the request fails (the global toast reports it).
    onMutate: async ({ id, payload }) => {
      if (payload.checked === undefined) return undefined;
      await queryClient.cancelQueries({ queryKey: shoppingListKeys.current });
      const previous = queryClient.getQueriesData<ShoppingList>({
        queryKey: shoppingListKeys.current,
      });
      queryClient.setQueriesData<ShoppingList>(
        { queryKey: shoppingListKeys.current },
        (list) =>
          list && {
            ...list,
            entries: list.entries.map((entry) =>
              entry.id === id
                ? { ...entry, checked: payload.checked as boolean }
                : entry,
            ),
          },
      );
      return { previous };
    },
    onError: (_error, _variables, context) => {
      for (const [key, data] of context?.previous ?? []) {
        queryClient.setQueryData(key, data);
      }
    },
    onSettled: () => invalidateShoppingLists(queryClient),
  });
}

export function useDeleteShoppingListEntry() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: deleteShoppingListEntry,
    onSuccess: () => invalidateShoppingLists(queryClient),
  });
}
