import { request } from "./client";

export type PantryEntry = {
  id: string;
  ingredientId: string;
  quantity: number;
  addedAt: string;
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

export const getPantry = async (): Promise<PantryEntry[]> =>
  request<PantryEntry[]>("/pantry");

export const getPantryEntryById = async (id: string): Promise<PantryEntry> =>
  request<PantryEntry>(`/pantry/${id}`);

export const createPantryEntry = async (payload: {
  ingredientId: string;
  quantity?: number;
}): Promise<PantryEntry> =>
  request<PantryEntry>("/pantry", {
    method: "POST",
    body: JSON.stringify(payload),
  });

export const updatePantryEntry = async (
  id: string,
  payload: { quantity: number },
): Promise<PantryEntry> =>
  request<PantryEntry>(`/pantry/${id}`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });

export const deletePantryEntry = async (id: string): Promise<void> =>
  request<void>(`/pantry/${id}`, {
    method: "DELETE",
  });
