import { request } from "./client";

export type RecipeIngredient = {
  id: string;
  recipeId: string;
  ingredientId: string;
  quantity: number;
  ingredient?: Ingredient | null;
};

export type Ingredient = {
  id: string;
  name: string;
  category?: string | null;
  unit?: string | null;
  price?: number | null;
  supermarket?: string | null;
};

export type RecipeStep = {
  id: string;
  recipeId: string;
  order: number;
  text: string;
};

export type Category = {
  id: string;
  type: "INGREDIENT" | "RECIPE";
  name: string;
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

export const addIngredientToRecipe = async (
  recipeId: string,
  payload: {
    ingredientId: string;
    quantity?: number;
  },
): Promise<RecipeIngredient> =>
  request<RecipeIngredient>(`/recipes/${recipeId}/ingredients`, {
    method: "POST",
    body: JSON.stringify(payload),
  });

export const updateRecipeIngredient = async (
  id: string,
  payload: { quantity: number },
): Promise<RecipeIngredient> =>
  request<RecipeIngredient>(`/recipe-ingredients/${id}`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });

export const deleteRecipeIngredient = async (id: string): Promise<void> =>
  request<void>(`/recipe-ingredients/${id}`, {
    method: "DELETE",
  });