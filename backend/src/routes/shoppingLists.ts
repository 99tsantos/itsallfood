import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { prisma } from "../lib/prisma.js";

const createShoppingListEntrySchema = z.object({
  shoppingListId: z.string().min(1),
  ingredientId: z.string().min(1),
  quantity: z.number().positive().default(1),
});

const createShoppingListSchema = z.object({
  name: z.string().trim().min(1).max(80),
});

const updateShoppingListEntrySchema = z.object({
  quantity: z.number().positive().optional(),
  checked: z.boolean().optional(),
});

const INGREDIENT_INCLUDE = { categoryRef: true } as const;

export async function shoppingListRoutes(server: FastifyInstance) {
  server.get("/shopping-lists", async () =>
    prisma.shoppingList.findMany({
      include: {
        entries: { include: { ingredient: { include: INGREDIENT_INCLUDE } } },
      },
      orderBy: { createdAt: "desc" },
      take: 50,
    }),
  );

  server.get("/shopping-lists/:id", async (request, reply) => {
    const { id } = request.params as { id: string };

    const shoppingList = await prisma.shoppingList.findUnique({
      where: { id },
      include: {
        entries: { include: { ingredient: { include: INGREDIENT_INCLUDE } } },
      },
    });

    if (!shoppingList) {
      return reply.code(404).send({ error: "Shopping list not found" });
    }

    return shoppingList;
  });

  server.post("/shopping-lists", async (request, reply) => {
    const { name } = createShoppingListSchema.parse(request.body ?? {});

    return prisma.shoppingList.create({
      data: { name: name.trim() },
      include: {
        entries: { include: { ingredient: { include: INGREDIENT_INCLUDE } } },
      },
    });
  });

  server.patch("/shopping-lists/:id", async (request, reply) => {
    const { id } = request.params as { id: string };
    const { name } = createShoppingListSchema.parse(request.body ?? {});

    const shoppingList = await prisma.shoppingList.findUnique({
      where: { id },
    });
    if (!shoppingList) {
      return reply.code(404).send({ error: "Shopping list not found" });
    }

    return prisma.shoppingList.update({
      where: { id },
      data: { name: name.trim() },
      include: {
        entries: { include: { ingredient: { include: INGREDIENT_INCLUDE } } },
      },
    });
  });

  server.delete("/shopping-lists/:id", async (request, reply) => {
    const { id } = request.params as { id: string };

    await prisma.shoppingList.delete({ where: { id } });
    return reply.code(204).send();
  });

  server.post("/shopping-list-entries", async (request) => {
    const { shoppingListId, ingredientId, quantity } =
      createShoppingListEntrySchema.parse(request.body ?? {});

    return prisma.shoppingListEntry.create({
      data: {
        shoppingListId,
        ingredientId,
        quantity,
        checked: false,
      },
      include: { ingredient: { include: INGREDIENT_INCLUDE } },
    });
  });

  server.patch("/shopping-list-entries/:id", async (request, reply) => {
    const { id } = request.params as { id: string };
    const { quantity, checked } = updateShoppingListEntrySchema.parse(
      request.body ?? {},
    );

    const existingEntry = await prisma.shoppingListEntry.findUnique({
      where: { id },
    });

    if (!existingEntry) {
      return reply.code(404).send({ error: "Shopping list entry not found" });
    }

    return prisma.shoppingListEntry.update({
      where: { id },
      data: {
        ...(quantity !== undefined ? { quantity } : {}),
        ...(checked !== undefined ? { checked } : {}),
      },
      include: { ingredient: { include: INGREDIENT_INCLUDE } },
    });
  });

  server.delete("/shopping-list-entries/:id", async (request, reply) => {
    const { id } = request.params as { id: string };

    await prisma.shoppingListEntry.delete({ where: { id } });
    return reply.code(204).send();
  });
}
