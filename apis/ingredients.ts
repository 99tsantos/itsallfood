import { request } from "./client";
import type { BaseIngredient } from "./types";

export type IngredientPrice = {
  id: string;
  ingredientId: string;
  supermarket: string;
  price: number;
  updatedAt?: string;
};

export type Ingredient = BaseIngredient & {
  createdAt?: string;
  updatedAt?: string;
  categoryId?: string | null;
  prices?: IngredientPrice[];
};

export type IngredientPriceInput = {
  supermarket: string;
  price: number;
};

export type IngredientInput = {
  name: string;
  unit?: string | null;
  category?: string | null;
  categoryId?: string | null;
  prices?: IngredientPriceInput[];
  price?: number | null;
  supermarket?: string | null;
};

export const getIngredients = async (): Promise<Ingredient[]> =>
  request<Ingredient[]>("/ingredients");

export const getIngredientById = async (id: string): Promise<Ingredient> =>
  request<Ingredient>(`/ingredients/${id}`);

export const getIngredientPrices = async (
  ingredientId: string,
): Promise<IngredientPrice[]> =>
  request<IngredientPrice[]>(`/ingredients/${ingredientId}/prices`);

export const upsertIngredientPrice = async (
  ingredientId: string,
  supermarket: string,
  price: number,
): Promise<IngredientPrice> =>
  request<IngredientPrice>(
    `/ingredients/${ingredientId}/prices/${encodeURIComponent(supermarket)}`,
    {
      method: "PUT",
      body: JSON.stringify({ price }),
    },
  );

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
