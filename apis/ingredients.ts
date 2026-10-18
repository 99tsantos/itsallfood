import { request } from "./client";
import type { BaseIngredient, Supermarket } from "./types";

export type IngredientPrice = {
  id: string;
  ingredientId: string;
  supermarketId: string;
  price: number;
  updatedAt?: string;
  supermarket?: Supermarket | null;
};

export type Ingredient = BaseIngredient & {
  createdAt?: string;
  updatedAt?: string;
  categoryId?: string | null;
  prices?: IngredientPrice[];
};

export type IngredientPriceInput = {
  supermarketId: string;
  price: number;
};

export type IngredientInput = {
  name: string;
  categoryId?: string | null;
  prices?: IngredientPriceInput[];
  isStaple?: boolean;
  stapleFloorQty?: number | null;
  stapleFloorUnit?: string | null;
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
  supermarketId: string,
  price: number,
): Promise<IngredientPrice> =>
  request<IngredientPrice>(
    `/ingredients/${ingredientId}/prices/${encodeURIComponent(supermarketId)}`,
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
