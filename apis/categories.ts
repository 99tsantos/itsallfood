import { request } from "./client";

export type Category = {
  id: string;
  type: "INGREDIENT" | "RECIPE";
  name: string;
};

export const getCategories = async (type?: "INGREDIENT" | "RECIPE"): Promise<Category[]> => {
  const params = type ? `?type=${type}` : "";
  return request<Category[]>(`/categories${params}`);
};

export const createCategory = async (payload: {
  name: string;
  type: "INGREDIENT" | "RECIPE";
}): Promise<Category> =>
  request<Category>("/categories", {
    method: "POST",
    body: JSON.stringify(payload),
  });

export const deleteCategory = async (id: string): Promise<void> =>
  request<void>(`/categories/${id}`, {
    method: "DELETE",
  });