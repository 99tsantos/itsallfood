import { request } from "./client";
import type { Category, CategoryType } from "./types";

export type { Category, CategoryType };

export const getCategories = async (
  type?: CategoryType,
): Promise<Category[]> => {
  const params = type ? `?type=${type}` : "";
  return request<Category[]>(`/categories${params}`);
};

export const createCategory = async (payload: {
  name: string;
  type: CategoryType;
}): Promise<Category> =>
  request<Category>("/categories", {
    method: "POST",
    body: JSON.stringify(payload),
  });

export const updateCategory = async (
  id: string,
  payload: { name?: string; isNonFood?: boolean },
): Promise<Category> =>
  request<Category>(`/categories/${id}`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });

export const deleteCategory = async (id: string): Promise<void> =>
  request<void>(`/categories/${id}`, {
    method: "DELETE",
  });
