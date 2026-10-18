import { request } from "./client";
import type { BaseIngredient } from "./types";

export type ShoppingListEntryIngredient = BaseIngredient;

export type ShoppingListEntry = {
  id: string;
  shoppingListId: string;
  ingredientId: string;
  quantity: number | null;
  unit: string | null;
  note?: string | null;
  checked: boolean;
  createdAt: string;
  ingredient?: ShoppingListEntryIngredient | null;
};

export type ShoppingList = {
  id: string;
  name: string;
  createdAt: string;
  entries: ShoppingListEntry[];
};

export const getShoppingLists = async (): Promise<ShoppingList[]> =>
  request<ShoppingList[]>("/shopping-lists");

export const getCurrentShoppingList = async (
  defaultName?: string,
): Promise<ShoppingList> => {
  const query =
    defaultName?.trim() && defaultName.trim().length > 0
      ? `?defaultName=${encodeURIComponent(defaultName.trim())}`
      : "";
  return request<ShoppingList>(`/shopping-lists/current${query}`);
};

export const getShoppingListById = async (id: string): Promise<ShoppingList> =>
  request<ShoppingList>(`/shopping-lists/${id}`);

export const createShoppingList = async (payload: {
  name: string;
}): Promise<ShoppingList> =>
  request<ShoppingList>("/shopping-lists", {
    method: "POST",
    body: JSON.stringify(payload),
  });

export const updateShoppingList = async (
  id: string,
  payload: { name: string },
): Promise<ShoppingList> =>
  request<ShoppingList>(`/shopping-lists/${id}`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });

export const deleteShoppingList = async (id: string): Promise<void> =>
  request<void>(`/shopping-lists/${id}`, {
    method: "DELETE",
  });

export const addIngredientToShoppingList = async (payload: {
  shoppingListId: string;
  ingredientId: string;
  quantity?: number | null;
  unit?: string | null;
  note?: string | null;
}): Promise<ShoppingListEntry> =>
  request<ShoppingListEntry>("/shopping-list-entries", {
    method: "POST",
    body: JSON.stringify(payload),
  });

export const updateShoppingListEntry = async (
  id: string,
  payload: {
    quantity?: number | null;
    unit?: string | null;
    note?: string | null;
    checked?: boolean;
  },
): Promise<ShoppingListEntry> =>
  request<ShoppingListEntry>(`/shopping-list-entries/${id}`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });

export const deleteShoppingListEntry = async (id: string): Promise<void> =>
  request<void>(`/shopping-list-entries/${id}`, {
    method: "DELETE",
  });
