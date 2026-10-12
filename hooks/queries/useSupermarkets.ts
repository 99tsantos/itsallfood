import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import {
  createSupermarket,
  deleteSupermarket,
  getSupermarkets,
  updateSupermarket,
} from "../../apis/supermarkets";

export const supermarketKeys = {
  all: ["supermarkets"] as const,
};

export function useSupermarketsQuery() {
  return useQuery({
    queryKey: supermarketKeys.all,
    queryFn: getSupermarkets,
  });
}

export function useCreateSupermarket() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: createSupermarket,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: supermarketKeys.all });
    },
  });
}

export function useUpdateSupermarket() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      payload,
    }: {
      id: string;
      payload: Parameters<typeof updateSupermarket>[1];
    }) => updateSupermarket(id, payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: supermarketKeys.all });
    },
  });
}

export function useDeleteSupermarket() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: deleteSupermarket,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: supermarketKeys.all });
    },
  });
}
