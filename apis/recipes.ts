import { request } from "./client";
import type { BaseIngredient, Category } from "./types";

export type { Category };
export type Ingredient = BaseIngredient;

export type RecipeIngredient = {
  id: string;
  recipeId: string;
  ingredientId: string;
  quantity: number | null;
  unit: string | null;
  note?: string | null;
  ingredient?: Ingredient | null;
};

export type RecipeStep = {
  id: string;
  recipeId: string;
  order: number;
  text: string;
};

export type CookLog = {
  id: string;
  recipeId: string;
  cookedAt: string;
};

export type Recipe = {
  id: string;
  title: string;
  description?: string | null;
  imageUrl?: string | null;
  prepTimeMin?: number | null;
  cookTimeMin?: number | null;
  servings: number;
  createdAt: string;
  updatedAt?: string;
  categoryId?: string | null;
  category?: Category | null;
  sourceUrl?: string | null;
  ingredients: RecipeIngredient[];
  steps: RecipeStep[];
  cookLogs?: CookLog[];
  _count?: { cookLogs: number };
};

export type RecipeIngredientInput = {
  ingredientId: string;
  quantity?: number | null;
  unit?: string | null;
  note?: string | null;
};

// Draft produced by the import parse/fetch endpoints. Ingredient rows carry
// RAW NAMES — linking them to catalog ingredients happens in the review
// screen, never server-side. `unit` is always null or a known unit; nothing
// is guessed for the user.
export type RecipeDraftIngredient = {
  rawName: string;
  quantity: number | null;
  unit: string | null;
  note: string | null;
};

export type RecipeDraftWarning = "tooManyIngredients" | "tooManySteps";

export type RecipeDraft = {
  title: string;
  description: string | null;
  imageUrl: string | null;
  prepTimeMin: number | null;
  cookTimeMin: number | null;
  servings: number | null;
  sourceUrl: string | null;
  steps: string[];
  ingredients: RecipeDraftIngredient[];
  /** Codes; the screen shows `t.recipes.importWarnings[code]`. */
  warnings: RecipeDraftWarning[];
};

export const getRecipes = async (): Promise<Recipe[]> =>
  request<Recipe[]>("/recipes");

export const getRecipeById = async (id: string): Promise<Recipe> =>
  request<Recipe>(`/recipes/${id}`);

export const createRecipe = async (payload: {
  title: string;
  description?: string | null;
  imageUrl?: string | null;
  // Import provenance, written by the import confirm flow only.
  sourceUrl?: string;
  prepTimeMin?: number | null;
  cookTimeMin?: number | null;
  servings?: number;
  categoryId?: string | null;
  steps: { text: string }[];
  ingredients?: RecipeIngredientInput[];
}): Promise<Recipe> =>
  request<Recipe>("/recipes", {
    method: "POST",
    body: JSON.stringify(payload),
  });

export const updateRecipe = async (
  id: string,
  // Optional fields: `undefined` keeps the stored value, `null` clears it.
  payload: {
    title?: string;
    description?: string | null;
    imageUrl?: string | null;
    prepTimeMin?: number | null;
    cookTimeMin?: number | null;
    servings?: number;
    categoryId?: string | null;
    steps?: { id?: string; text: string }[];
    ingredients?: RecipeIngredientInput[];
  },
): Promise<Recipe> =>
  request<Recipe>(`/recipes/${id}`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });

export const deleteRecipe = async (id: string): Promise<void> =>
  request<void>(`/recipes/${id}`, {
    method: "DELETE",
  });

// Import: both endpoints only PARSE. Server-side fetch is slow (8s budget) —
// allow a longer client timeout than the default 10s.
export const parseRecipeDraft = async (text: string): Promise<RecipeDraft> =>
  request<RecipeDraft>("/recipes/import/parse", {
    method: "POST",
    body: JSON.stringify({ text }),
    timeoutMs: 20_000,
  });

export const fetchRecipeDraft = async (url: string): Promise<RecipeDraft> =>
  request<RecipeDraft>("/recipes/import/url", {
    method: "POST",
    body: JSON.stringify({ url }),
    timeoutMs: 30_000,
  });

export const logCook = async (recipeId: string): Promise<CookLog> =>
  request<CookLog>(`/recipes/${recipeId}/cook`, {
    method: "POST",
  });

export const addIngredientToRecipe = async (
  recipeId: string,
  payload: RecipeIngredientInput,
): Promise<RecipeIngredient> =>
  request<RecipeIngredient>(`/recipes/${recipeId}/ingredients`, {
    method: "POST",
    body: JSON.stringify(payload),
  });

export const updateRecipeIngredient = async (
  id: string,
  payload: {
    quantity?: number | null;
    unit?: string | null;
    note?: string | null;
  },
): Promise<RecipeIngredient> =>
  request<RecipeIngredient>(`/recipe-ingredients/${id}`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });

export const deleteRecipeIngredient = async (id: string): Promise<void> =>
  request<void>(`/recipe-ingredients/${id}`, {
    method: "DELETE",
  });
