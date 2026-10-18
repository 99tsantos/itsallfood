import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import {
  createPantryEntry,
  deletePantryEntry,
  getPantry,
  updatePantryEntry,
} from "../../apis/pantry";

export const pantryKeys = {
  all: ["pantry"] as const,
};

export function usePantryQuery() {
  return useQuery({
    queryKey: pantryKeys.all,
    queryFn: getPantry,
  });
}

export function useCreatePantryEntry() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: createPantryEntry,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: pantryKeys.all });
    },
  });
}

export function useUpdatePantryEntry() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      payload,
    }: {
      id: string;
      payload: Parameters<typeof updatePantryEntry>[1];
    }) => updatePantryEntry(id, payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: pantryKeys.all });
    },
  });
}

export function useDeletePantryEntry() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: deletePantryEntry,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: pantryKeys.all });
    },
  });
}
