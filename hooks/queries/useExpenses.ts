import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { createExpense, deleteExpense, getExpenses } from "../../apis/expenses";

export const expenseKeys = {
  all: ["expenses"] as const,
  month: (month: string) => ["expenses", "month", month] as const,
};

export function useExpensesQuery(month: string | null) {
  return useQuery({
    queryKey: expenseKeys.month(month ?? ""),
    queryFn: () => getExpenses(month as string),
    enabled: Boolean(month),
  });
}

function invalidateExpenses(queryClient: ReturnType<typeof useQueryClient>) {
  void queryClient.invalidateQueries({ queryKey: expenseKeys.all });
}

export function useCreateExpense() {
  const queryClient = useQueryClient();
  return useMutation({
    meta: { handlesOwnError: true },
    mutationFn: createExpense,
    onSuccess: () => invalidateExpenses(queryClient),
  });
}

export function useDeleteExpense() {
  const queryClient = useQueryClient();
  return useMutation({
    meta: { handlesOwnError: true },
    mutationFn: deleteExpense,
    onSuccess: () => invalidateExpenses(queryClient),
  });
}
