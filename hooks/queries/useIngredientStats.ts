import { useQuery } from "@tanstack/react-query";

import { getIngredientStats } from "../../apis/ingredients";

// Own file so useShoppingLists can import the key without a require cycle
// (useIngredients already imports from useShoppingLists).
export const ingredientStatsKeys = {
  all: ["ingredient-stats"] as const,
};

export function useIngredientStatsQuery() {
  return useQuery({
    queryKey: ingredientStatsKeys.all,
    queryFn: getIngredientStats,
  });
}
