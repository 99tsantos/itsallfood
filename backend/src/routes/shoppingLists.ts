import type { FastifyInstance } from "fastify";
import { z } from "zod";
import {
  entryQuantityUnitRefine,
  normalizeNote,
  noteSchema,
  unitSchema,
} from "../lib/entryValidation.js";
import { prisma } from "../lib/prisma.js";

const createShoppingListEntrySchema = z
  .object({
    shoppingListId: z.string().min(1),
    ingredientId: z.string().min(1),
    quantity: z.number().positive().nullish(),
    unit: unitSchema,
    note: noteSchema,
  })
  .refine(entryQuantityUnitRefine, {
    message: "unit requires quantity",
    path: ["unit"],
  });

const createShoppingListSchema = z.object({
  name: z.string().trim().min(1).max(80),
});

// PATCH accepts name and/or store. Store-only updates (setting/clearing the
// list's supermarket) intentionally don't require a name.
const updateShoppingListSchema = z
  .object({
    name: z.string().trim().min(1).max(80).optional(),
    supermarketId: z.string().min(1).nullish(),
  })
  .refine(
    (body) => body.name !== undefined || body.supermarketId !== undefined,
    {
      message: "name or supermarketId is required",
    },
  );

const currentShoppingListQuerySchema = z.object({
  defaultName: z.string().trim().min(1).max(80).nullish(),
});

const updateShoppingListEntrySchema = z
  .object({
    quantity: z.number().positive().nullish(),
    unit: unitSchema,
    note: noteSchema,
    checked: z.boolean().optional(),
  })
  .refine(entryQuantityUnitRefine, {
    message: "unit requires quantity",
    path: ["unit"],
  });

const INGREDIENT_INCLUDE = { categoryRef: true } as const;

export async function shoppingListRoutes(server: FastifyInstance) {
  server.get("/shopping-lists", async (request) =>
    prisma.shoppingList.findMany({
      where: { userId: request.userId },
      include: {
        entries: { include: { ingredient: { include: INGREDIENT_INCLUDE } } },
      },
      orderBy: { createdAt: "desc" },
      take: 50,
    }),
  );

  server.get("/shopping-lists/current", async (request) => {
    const { defaultName } = currentShoppingListQuerySchema.parse(
      request.query ?? {},
    );
    const name =
      defaultName?.trim() && defaultName.trim().length > 0
        ? defaultName.trim()
        : "Shopping List";

    // Oldest wins so concurrent first-loads converge on one canonical list.
    const existing = await prisma.shoppingList.findFirst({
      where: { userId: request.userId },
      include: {
        entries: { include: { ingredient: { include: INGREDIENT_INCLUDE } } },
      },
      orderBy: { createdAt: "asc" },
    });

    if (existing) {
      return existing;
    }

    return prisma.shoppingList.create({
      data: { userId: request.userId, name },
      include: {
        entries: { include: { ingredient: { include: INGREDIENT_INCLUDE } } },
      },
    });
  });

  server.get("/shopping-lists/:id", async (request, reply) => {
    const { id } = request.params as { id: string };

    const shoppingList = await prisma.shoppingList.findFirst({
      where: { id, userId: request.userId },
      include: {
        entries: { include: { ingredient: { include: INGREDIENT_INCLUDE } } },
      },
    });

    if (!shoppingList) {
      return reply.code(404).send({ error: "Shopping list not found" });
    }

    return shoppingList;
  });

  server.post("/shopping-lists", async (request) => {
    const { name } = createShoppingListSchema.parse(request.body ?? {});

    return prisma.shoppingList.create({
      data: { userId: request.userId, name: name.trim() },
      include: {
        entries: { include: { ingredient: { include: INGREDIENT_INCLUDE } } },
      },
    });
  });

  server.patch("/shopping-lists/:id", async (request, reply) => {
    const { id } = request.params as { id: string };
    const { name, supermarketId } = updateShoppingListSchema.parse(
      request.body ?? {},
    );

    const shoppingList = await prisma.shoppingList.findFirst({
      where: { id, userId: request.userId },
    });
    if (!shoppingList) {
      return reply.code(404).send({ error: "Shopping list not found" });
    }

    // Turning empty string / null into null clears the store; a missing field
    // leaves the existing store untouched.
    const nextSupermarketId =
      supermarketId === undefined
        ? shoppingList.supermarketId
        : supermarketId == null || supermarketId.trim() === ""
          ? null
          : supermarketId.trim();
    if (nextSupermarketId) {
      const supermarket = await prisma.supermarket.findUnique({
        where: { id: nextSupermarketId },
      });
      if (!supermarket) {
        return reply.code(400).send({ error: "Invalid supermarket" });
      }
    }

    return prisma.shoppingList.update({
      where: { id, userId: request.userId },
      data: {
        ...(name !== undefined ? { name: name.trim() } : {}),
        ...(supermarketId !== undefined
          ? { supermarketId: nextSupermarketId }
          : {}),
      },
      include: {
        entries: { include: { ingredient: { include: INGREDIENT_INCLUDE } } },
      },
    });
  });

  server.delete("/shopping-lists/:id", async (request, reply) => {
    const { id } = request.params as { id: string };

    await prisma.shoppingList.delete({ where: { id, userId: request.userId } });
    return reply.code(204).send();
  });

  server.post("/shopping-list-entries", async (request, reply) => {
    const { shoppingListId, ingredientId, quantity, unit, note } =
      createShoppingListEntrySchema.parse(request.body ?? {});

    const shoppingList = await prisma.shoppingList.findFirst({
      where: { id: shoppingListId, userId: request.userId },
    });
    if (!shoppingList) {
      return reply.code(404).send({ error: "Shopping list not found" });
    }

    const ingredient = await prisma.ingredient.findFirst({
      where: { id: ingredientId, userId: request.userId },
    });
    if (!ingredient) {
      return reply.code(400).send({ error: "invalid ingredient" });
    }

    return prisma.shoppingListEntry.create({
      data: {
        shoppingListId,
        ingredientId,
        quantity: quantity ?? null,
        unit: unit ?? null,
        note: normalizeNote(note) ?? null,
        checked: false,
      },
      include: { ingredient: { include: INGREDIENT_INCLUDE } },
    });
  });

  server.patch("/shopping-list-entries/:id", async (request, reply) => {
    const { id } = request.params as { id: string };
    const { quantity, unit, note, checked } =
      updateShoppingListEntrySchema.parse(request.body ?? {});

    const existingEntry = await prisma.shoppingListEntry.findFirst({
      where: { id, shoppingList: { userId: request.userId } },
    });

    if (!existingEntry) {
      return reply.code(404).send({ error: "Shopping list entry not found" });
    }

    const nextQuantity =
      quantity === undefined ? existingEntry.quantity : quantity;
    const nextUnit = unit === undefined ? existingEntry.unit : unit;
    if (nextUnit != null && nextQuantity == null) {
      return reply.code(400).send({ error: "unit requires quantity" });
    }

    return prisma.shoppingListEntry.update({
      where: { id, shoppingList: { userId: request.userId } },
      data: {
        ...(quantity !== undefined ? { quantity } : {}),
        ...(unit !== undefined ? { unit } : {}),
        ...(note !== undefined ? { note: normalizeNote(note) } : {}),
        ...(checked !== undefined ? { checked } : {}),
      },
      include: { ingredient: { include: INGREDIENT_INCLUDE } },
    });
  });

  server.delete("/shopping-list-entries/:id", async (request, reply) => {
    const { id } = request.params as { id: string };

    const existingEntry = await prisma.shoppingListEntry.findFirst({
      where: { id, shoppingList: { userId: request.userId } },
    });
    if (!existingEntry) {
      return reply.code(404).send({ error: "Shopping list entry not found" });
    }

    await prisma.shoppingListEntry.delete({ where: { id } });
    return reply.code(204).send();
  });
}
