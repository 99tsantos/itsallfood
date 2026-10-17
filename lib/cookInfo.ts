import type { Recipe } from "../apis/recipes";

export type CookInfo = {
  cookCount: number;
  lastCookedAt: string | null;
};

/**
 * Unwraps the raw Prisma cook payload (`_count.cookLogs` + newest `cookLogs[0]`)
 * so both the recipes hub and the recipe detail read it the same way.
 */
export function getCookInfo(recipe: Recipe): CookInfo {
  return {
    cookCount: recipe._count?.cookLogs ?? 0,
    lastCookedAt: recipe.cookLogs?.[0]?.cookedAt ?? null,
  };
}
