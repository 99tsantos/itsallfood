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

export type Recipe = {
  id: string;
  title: string;
  instructions: string;
  servings: number;
  createdAt: string;
  ingredients: RecipeIngredient[];
};

const API_BASE_URL = "http://localhost:4000";

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers ?? {}),
    },
    ...init,
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(errorText || "Request failed");
  }

  if (response.status === 204) {
    return undefined as T;
  }

  return (await response.json()) as T;
}

export const getRecipes = async (): Promise<Recipe[]> =>
  request<Recipe[]>("/recipes");

export const getRecipeById = async (id: string): Promise<Recipe> =>
  request<Recipe>(`/recipes/${id}`);

export const createRecipe = async (payload: {
  title: string;
  instructions: string;
  servings?: number;
}): Promise<Recipe> =>
  request<Recipe>("/recipes", {
    method: "POST",
    body: JSON.stringify(payload),
  });

export const updateRecipe = async (
  id: string,
  payload: { title?: string; instructions?: string; servings?: number },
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
