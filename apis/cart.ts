export type CartEntryIngredient = {
  id: string;
  name: string;
  category?: string | null;
  unit?: string | null;
  price?: number | null;
  supermarket?: string | null;
};

export type CartEntry = {
  id: string;
  shoppingListId: string;
  ingredientId: string;
  quantity: number;
  checked: boolean;
  createdAt: string;
  ingredient?: CartEntryIngredient | null;
};

export type ShoppingList = {
  id: string;
  name: string;
  createdAt: string;
  entries: CartEntry[];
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

export const getCart = async (): Promise<ShoppingList[]> =>
  request<ShoppingList[]>("/cart");

export const getCartById = async (id: string): Promise<ShoppingList> =>
  request<ShoppingList>(`/cart/${id}`);

export const createCart = async (payload: {
  name: string;
}): Promise<ShoppingList> =>
  request<ShoppingList>("/cart", {
    method: "POST",
    body: JSON.stringify(payload),
  });

export const updateCart = async (
  id: string,
  payload: { name: string },
): Promise<ShoppingList> =>
  request<ShoppingList>(`/cart/${id}`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });

export const deleteCart = async (id: string): Promise<void> =>
  request<void>(`/cart/${id}`, {
    method: "DELETE",
  });

export const addIngredientToCart = async (payload: {
  shoppingListId: string;
  ingredientId: string;
  quantity?: number;
  checked?: boolean;
}): Promise<CartEntry> =>
  request<CartEntry>("/cart/ingredients", {
    method: "POST",
    body: JSON.stringify(payload),
  });

export const updateCartIngredient = async (
  id: string,
  payload: { quantity?: number; checked?: boolean },
): Promise<CartEntry> =>
  request<CartEntry>(`/cart/ingredients/${id}`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });

export const deleteCartIngredient = async (id: string): Promise<void> =>
  request<void>(`/cart/ingredients/${id}`, {
    method: "DELETE",
  });

export const getShoppingLists = async (): Promise<ShoppingList[]> =>
  request<ShoppingList[]>("/shopping-lists");

export const createShoppingList = async (payload: {
  name: string;
}): Promise<ShoppingList> =>
  request<ShoppingList>("/shopping-lists", {
    method: "POST",
    body: JSON.stringify(payload),
  });

export const addIngredientToShoppingList = async (payload: {
  shoppingListId: string;
  ingredientId: string;
  quantity?: number;
  checked?: boolean;
}): Promise<CartEntry> =>
  request<CartEntry>("/shopping-list-entries", {
    method: "POST",
    body: JSON.stringify(payload),
  });

export const updateShoppingListEntry = async (
  id: string,
  payload: { quantity?: number; checked?: boolean },
): Promise<CartEntry> =>
  request<CartEntry>(`/shopping-list-entries/${id}`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
