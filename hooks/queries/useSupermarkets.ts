import {
  type QueryClient,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";

import {
  createSupermarket,
  deleteSupermarket,
  getSupermarkets,
  type Supermarket,
  updateSupermarket,
} from "../../apis/supermarkets";
import { expenseKeys } from "./useExpenses";
import { shoppingListKeys } from "./useShoppingLists";

export const supermarketKeys = {
  all: ["supermarkets"] as const,
};

// Lists (planned store) and ledger rows embed the store, so a rename or
// delete must refresh them too, not only the store list.
function invalidateStoreReaders(queryClient: QueryClient) {
  void queryClient.invalidateQueries({ queryKey: supermarketKeys.all });
  void queryClient.invalidateQueries({ queryKey: shoppingListKeys.all });
  void queryClient.invalidateQueries({ queryKey: expenseKeys.all });
}

export function useSupermarketsQuery() {
  return useQuery({
    queryKey: supermarketKeys.all,
    queryFn: getSupermarkets,
  });
}

export function useCreateSupermarket() {
  const queryClient = useQueryClient();
  return useMutation({
    meta: { handlesOwnError: true },
    mutationFn: createSupermarket,
    onSuccess: (created) => {
      // Show it in open pickers now; the refetch below confirms the order.
      queryClient.setQueryData<Supermarket[]>(supermarketKeys.all, (current) =>
        current
          ? [...current, created].sort((a, b) => a.name.localeCompare(b.name))
          : current,
      );
      void queryClient.invalidateQueries({ queryKey: supermarketKeys.all });
    },
  });
}

export function useUpdateSupermarket() {
  const queryClient = useQueryClient();
  return useMutation({
    meta: { handlesOwnError: true },
    mutationFn: ({
      id,
      payload,
    }: {
      id: string;
      payload: Parameters<typeof updateSupermarket>[1];
    }) => updateSupermarket(id, payload),
    onSuccess: () => invalidateStoreReaders(queryClient),
  });
}

export function useDeleteSupermarket() {
  const queryClient = useQueryClient();
  return useMutation({
    meta: { handlesOwnError: true },
    mutationFn: deleteSupermarket,
    onSuccess: () => invalidateStoreReaders(queryClient),
  });
}
