import { request } from "./client";
import type { Supermarket } from "./types";

export type { Supermarket };

export const getSupermarkets = async (): Promise<Supermarket[]> =>
  request<Supermarket[]>("/supermarkets");

export const createSupermarket = async (payload: {
  name: string;
}): Promise<Supermarket> =>
  request<Supermarket>("/supermarkets", {
    method: "POST",
    body: JSON.stringify(payload),
  });

export const updateSupermarket = async (
  id: string,
  payload: { name: string },
): Promise<Supermarket> =>
  request<Supermarket>(`/supermarkets/${id}`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });

export const deleteSupermarket = async (id: string): Promise<void> =>
  request<void>(`/supermarkets/${id}`, {
    method: "DELETE",
  });
