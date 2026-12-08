import { request } from "./client";
import type { BaseIngredient, Supermarket } from "./types";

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
  /** Store this list is planned for (optional; pre-fills price capture UI). */
  supermarketId?: string | null;
  supermarket?: Supermarket | null;
  /** Written once, when the list is completed. */
  completedAt?: string | null;
  /** Snapshot of the auto-estimated total at completion, in minor units. */
  estimatedTotalMinor?: number | null;
  /** Currency of `estimatedTotalMinor`. */
  estimatedCurrency?: string | null;
  createdAt: string;
  entries: ShoppingListEntry[];
};

export type ShoppingListEstimateCandidate = {
  /** Price of one observed product (pack). */
  priceMinor: number;
  /** Packs needed to cover the entry's quantity (whole packs, rounded up). */
  packCount: number;
  /** priceMinor × packCount — what the list total sums. */
  lineTotalMinor: number;
  currency: string;
  supermarketId: string;
  supermarketName: string | null;
  packQty: number | null;
  packUnit: string | null;
  brand: string | null;
  observedAt: string;
};

export type ShoppingListEstimateRow = {
  entryId: string;
  ingredientId: string;
  ingredientName: string;
  /** Cheapest current price: list store first, cheapest elsewhere as fallback. */
  candidate: ShoppingListEstimateCandidate | null;
  /** Latest observation, used to pre-fill the capture form. */
  prefill: ShoppingListEstimateCandidate | null;
};

export type ShoppingListEstimate = {
  shoppingListId: string;
  supermarketId: string | null;
  currency: string | null;
  totalMinor: number | null;
  pricedCount: number;
  unpricedCount: number;
  otherCurrencies: Array<{ currency: string; count: number }>;
  rows: ShoppingListEstimateRow[];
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

// PATCH accepts name and/or store; a store-only update doesn't require a
// rename. `supermarketId: null` clears the store.
export const updateShoppingList = async (
  id: string,
  payload: {
    name?: string;
    supermarketId?: string | null;
  },
): Promise<ShoppingList> =>
  request<ShoppingList>(`/shopping-lists/${id}`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });

export const deleteShoppingList = async (id: string): Promise<void> =>
  request<void>(`/shopping-lists/${id}`, {
    method: "DELETE",
  });

// Cheapest current price per ingredient + honest total + capture prefill.
export const getShoppingListEstimate = async (
  id: string,
): Promise<ShoppingListEstimate> =>
  request<ShoppingListEstimate>(`/shopping-lists/${id}/estimate`);

// Records one trip: writes completedAt + estimatedTotalMinor (checked entries
// only) + one ESTIMATE expense row, and, for the current list, moves the
// unchecked entries to a fresh current list. With `mergeIntoPantry` the
// checked entries are added to the pantry in the same transaction. 400 when
// nothing is checked; 409 when the list was already completed.
export const completeShoppingList = async (id: string): Promise<ShoppingList> =>
  request<ShoppingList>(`/shopping-lists/${id}/complete`, {
    method: "POST",
    body: JSON.stringify({ mergeIntoPantry: true }),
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
