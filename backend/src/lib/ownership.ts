import type { CategoryType, Prisma } from "@prisma/client";

import { prisma } from "./prisma.js";

// Ownership checks for ids the client sends. Routes keep their own status
// codes: a referenced id that isn't the user's is a 400 ("invalid …"), the
// resource in the URL not being found is a 404. One place to change when rows
// stop being scoped by user alone.

export const ownsIngredient = async (
  userId: string,
  id: string,
): Promise<boolean> =>
  (await prisma.ingredient.count({ where: { id, userId } })) > 0;

export const ownsSupermarket = async (
  userId: string,
  id: string,
): Promise<boolean> =>
  (await prisma.supermarket.count({ where: { id, userId } })) > 0;

// True when every id belongs to the user (duplicates allowed, empty = true).
export const ownsSupermarkets = async (
  userId: string,
  ids: string[],
): Promise<boolean> => {
  const uniqueIds = [...new Set(ids)];
  if (uniqueIds.length === 0) {
    return true;
  }
  const owned = await prisma.supermarket.count({
    where: { userId, id: { in: uniqueIds } },
  });
  return owned === uniqueIds.length;
};

// A category is only valid for the kind of row it is attached to.
export const ownsCategory = async (
  userId: string,
  id: string,
  type: CategoryType,
): Promise<boolean> =>
  (await prisma.category.count({ where: { id, userId, type } })) > 0;

export const findOwnedShoppingList = <
  Include extends Prisma.ShoppingListInclude = Record<string, never>,
>(
  userId: string,
  id: string,
  include?: Include,
) =>
  prisma.shoppingList.findFirst({
    where: { id, userId },
    include,
  }) as Promise<Prisma.ShoppingListGetPayload<{ include: Include }> | null>;
