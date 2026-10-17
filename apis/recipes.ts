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

export const getRecipes = async (): Promise<Recipe[]> =>
  request<Recipe[]>("/recipes");

export const getRecipeById = async (id: string): Promise<Recipe> =>
  request<Recipe>(`/recipes/${id}`);

export const createRecipe = async (payload: {
  title: string;
  description?: string;
  imageUrl?: string;
  prepTimeMin?: number;
  cookTimeMin?: number;
  servings?: number;
  categoryId?: string;
  steps: { text: string }[];
  ingredients?: RecipeIngredientInput[];
}): Promise<Recipe> =>
  request<Recipe>("/recipes", {
    method: "POST",
    body: JSON.stringify(payload),
  });

export const updateRecipe = async (
  id: string,
  payload: {
    title?: string;
    description?: string;
    imageUrl?: string;
    prepTimeMin?: number;
    cookTimeMin?: number;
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
  payload: { quantity?: number | null; unit?: string | null; note?: string | null },
): Promise<RecipeIngredient> =>
  request<RecipeIngredient>(`/recipe-ingredients/${id}`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });

export const deleteRecipeIngredient = async (id: string): Promise<void> =>
  request<void>(`/recipe-ingredients/${id}`, {
    method: "DELETE",
  });
