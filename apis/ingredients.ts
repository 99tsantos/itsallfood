import { request } from "./client";

export type Ingredient = {
  id: string;
  name: string;
  category?: string | null;
  unit?: string | null;
  price?: number | null;
  supermarket?: string | null;
  createdAt?: string;
  updatedAt?: string;
};

export type IngredientInput = {
  name: string;
  unit?: string | null;
  category?: string | null;
  price?: number | null;
  supermarket?: string | null;
};

export const getIngredients = async (): Promise<Ingredient[]> =>
  request<Ingredient[]>("/ingredients");

export const getIngredientById = async (id: string): Promise<Ingredient> =>
  request<Ingredient>(`/ingredients/${id}`);

export const createIngredient = async (
  payload: IngredientInput,
): Promise<Ingredient> =>
  request<Ingredient>("/ingredients", {
    method: "POST",
    body: JSON.stringify(payload),
  });

export const updateIngredient = async (
  id: string,
  payload: Partial<IngredientInput>,
): Promise<Ingredient> =>
  request<Ingredient>(`/ingredients/${id}`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });

export const deleteIngredient = async (id: string): Promise<void> =>
  request<void>(`/ingredients/${id}`, {
    method: "DELETE",
  });
