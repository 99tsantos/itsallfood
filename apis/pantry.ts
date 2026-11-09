import { request } from "./client";
import type { BaseIngredient } from "./types";

export type Ingredient = BaseIngredient;

export type PantryEntry = {
  id: string;
  ingredientId: string;
  quantity: number | null;
  unit: string | null;
  note?: string | null;
  addedAt: string;
  ingredient?: Ingredient | null;
};

export const getPantry = async (): Promise<PantryEntry[]> =>
  request<PantryEntry[]>("/pantry");

export const getPantryEntryById = async (id: string): Promise<PantryEntry> =>
  request<PantryEntry>(`/pantry/${id}`);

export const createPantryEntry = async (payload: {
  ingredientId: string;
  quantity?: number | null;
  unit?: string | null;
  note?: string | null;
}): Promise<PantryEntry> =>
  request<PantryEntry>("/pantry", {
    method: "POST",
    body: JSON.stringify(payload),
  });

export const updatePantryEntry = async (
  id: string,
  payload: {
    quantity?: number | null;
    unit?: string | null;
    note?: string | null;
  },
): Promise<PantryEntry> =>
  request<PantryEntry>(`/pantry/${id}`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });

export const deletePantryEntry = async (id: string): Promise<void> =>
  request<void>(`/pantry/${id}`, {
    method: "DELETE",
  });
