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
