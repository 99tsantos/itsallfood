import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import {
  createCategory,
  deleteCategory,
  getCategories,
  updateCategory,
} from "../../apis/categories";
import type { Category, CategoryType } from "../../apis/types";

export const categoryKeys = {
  all: ["categories"] as const,
  byType: (type?: CategoryType) => ["categories", type ?? "all"] as const,
};

export function useCategoriesQuery(type?: CategoryType) {
  return useQuery({
    queryKey: categoryKeys.byType(type),
    queryFn: () => getCategories(type),
  });
}

export function useCreateCategory() {
  const queryClient = useQueryClient();
  return useMutation({
    meta: { handlesOwnError: true },
    mutationFn: createCategory,
    onSuccess: (created) => {
      // Show it in open pickers now; the refetch below confirms the order.
      for (const key of [
        categoryKeys.byType(created.type),
        categoryKeys.byType(),
      ]) {
        queryClient.setQueryData<Category[]>(key, (current) =>
          current
            ? [...current, created].sort((a, b) => a.name.localeCompare(b.name))
            : current,
        );
      }
      void queryClient.invalidateQueries({ queryKey: categoryKeys.all });
    },
  });
}

export function useUpdateCategory() {
  const queryClient = useQueryClient();
  return useMutation({
    meta: { handlesOwnError: true },
    mutationFn: ({
      id,
      payload,
    }: {
      id: string;
      payload: Parameters<typeof updateCategory>[1];
    }) => updateCategory(id, payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: categoryKeys.all });
    },
  });
}

export function useDeleteCategory() {
  const queryClient = useQueryClient();
  return useMutation({
    meta: { handlesOwnError: true },
    mutationFn: deleteCategory,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: categoryKeys.all });
    },
  });
}
