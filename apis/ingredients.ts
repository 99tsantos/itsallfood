import { request } from "./client";
import type { BaseIngredient, Supermarket } from "./types";

// Currency codes understood by the backend validation (EUR/USD for now).
export type PriceCurrency = "EUR" | "USD";

// Append-only price observation, mirrors backend `IngredientPrice`.
export type IngredientPrice = {
  id: string;
  ingredientId: string;
  supermarketId: string;
  priceMinor: number;
  currency: string;
  observedAt: string;
  packQty: number | null;
  packUnit: string | null;
  brand: string | null;
  isPromo: boolean | null;
  supermarket?: Supermarket | null;
};

export type Ingredient = BaseIngredient & {
  createdAt?: string;
  updatedAt?: string;
  categoryId?: string | null;
  prices?: IngredientPrice[];
};

/** Purchase stats from finished trips; never-bought ingredients are absent. */
export type IngredientStats = {
  ingredientId: string;
  /** Distinct finished trips that included the ingredient. */
  boughtCount: number;
  /** Null when never bought on a finished list. */
  lastBoughtAt: string | null;
  /** Newest logged price, any store. */
  lastPrice: { priceMinor: number; currency: string } | null;
};

export type PriceObservationInput = {
  supermarketId: string;
  /** Integer minor units (e.g. cents) — see lib/money.ts. */
  priceMinor: number;
  currency: PriceCurrency;
  packQty?: number | null;
  packUnit?: string | null;
  brand?: string | null;
  isPromo?: boolean | null;
};

export type IngredientInput = {
  name: string;
  categoryId?: string | null;
  prices?: PriceObservationInput[];
  isStaple?: boolean;
  stapleFloorQty?: number | null;
  stapleFloorUnit?: string | null;
};

export const getIngredients = async (): Promise<Ingredient[]> =>
  request<Ingredient[]>("/ingredients");

export const getIngredientStats = async (): Promise<IngredientStats[]> =>
  request<IngredientStats[]>("/ingredients/stats");

export const getIngredientById = async (id: string): Promise<Ingredient> =>
  request<Ingredient>(`/ingredients/${id}`);

export const getIngredientPrices = async (
  ingredientId: string,
): Promise<IngredientPrice[]> =>
  request<IngredientPrice[]>(`/ingredients/${ingredientId}/prices`);

// Server-computed "current price": the latest observation per
// (supermarket, pack, brand), derived by the shared backend helper
// (lib/prices.ts) that also drives the shopping-list estimate.
export const getIngredientPricesCurrent = async (
  ingredientId: string,
): Promise<IngredientPrice[]> =>
  request<IngredientPrice[]>(`/ingredients/${ingredientId}/prices/current`);

// Insert-only price logging, shared by every price capture entry point
// (shopping-list row capture and "Log price" both call this one function).
// The backend dedupes: a same-day identical observation returns the existing
// row.
export const logPrice = async (
  ingredientId: string,
  observation: PriceObservationInput,
): Promise<IngredientPrice> =>
  request<IngredientPrice>(`/ingredients/${ingredientId}/prices`, {
    method: "POST",
    body: JSON.stringify(observation),
  });

// Deletes one mistyped observation; the previous one for the same
// store/pack/brand becomes the current price again.
export const deletePrice = async (
  ingredientId: string,
  priceId: string,
): Promise<void> =>
  request<void>(`/ingredients/${ingredientId}/prices/${priceId}`, {
    method: "DELETE",
  });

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
