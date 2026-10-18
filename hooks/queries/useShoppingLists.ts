import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import {
  addIngredientToShoppingList,
  createShoppingList,
  deleteShoppingList,
  deleteShoppingListEntry,
  getCurrentShoppingList,
  getShoppingLists,
  updateShoppingList,
  updateShoppingListEntry,
} from "../../apis/shoppingLists";

export const shoppingListKeys = {
  all: ["shopping-lists"] as const,
  current: ["shopping-lists", "current"] as const,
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

function invalidateShoppingLists(queryClient: ReturnType<typeof useQueryClient>) {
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
    onSuccess: () => invalidateShoppingLists(queryClient),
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
