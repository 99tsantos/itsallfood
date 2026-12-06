import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import {
  createPantryEntry,
  deletePantryEntry,
  getPantry,
  type PantryEntry,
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
    onSuccess: (updated) => {
      // Write the result in right away, so the next stepper tap reads the
      // new amount instead of the pre-refetch one.
      queryClient.setQueryData<PantryEntry[]>(pantryKeys.all, (current) =>
        current?.map((entry) =>
          entry.id === updated.id ? { ...entry, ...updated } : entry,
        ),
      );
      void queryClient.invalidateQueries({ queryKey: pantryKeys.all });
    },
  });
}

export function useDeletePantryEntry() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: deletePantryEntry,
    onSuccess: (_data, id) => {
      queryClient.setQueryData<PantryEntry[]>(pantryKeys.all, (current) =>
        current?.filter((entry) => entry.id !== id),
      );
      void queryClient.invalidateQueries({ queryKey: pantryKeys.all });
    },
  });
}
