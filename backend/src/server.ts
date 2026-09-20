import Fastify from "fastify";
import cors from "@fastify/cors";
import dotenv from "dotenv";
import { prisma } from "./lib/prisma.js";

dotenv.config();

const server = Fastify({ logger: true });

await server.register(cors, {
  origin: process.env.CORS_ORIGIN?.split(",") ?? true,
});

server.get("/health", async () => ({
  ok: true,
  timestamp: new Date().toISOString(),
}));
server.get("/items", async () =>
  prisma.item.findMany({ orderBy: { name: "asc" } }),
);

server.post("/items", async (request, reply) => {
  const { name, unit, category } = (request.body ?? {}) as {
    name?: string;
    unit?: string;
    category?: string;
  };

  if (!name || !name.trim()) {
    return reply.code(400).send({ error: "Name is required" });
  }

  return prisma.item.create({
    data: {
      name: name.trim(),
      unit: unit?.trim() || null,
      category: category?.trim() || null,
    },
  });
});

server.get("/pantry", async () =>
  prisma.pantryEntry.findMany({
    include: { item: true },
    orderBy: { addedAt: "desc" },
  }),
);

server.post("/pantry", async (request, reply) => {
  const { itemId, quantity } = (request.body ?? {}) as {
    itemId?: string;
    quantity?: number;
  };

  if (!itemId) {
    return reply.code(400).send({ error: "itemId is required" });
  }

  return prisma.pantryEntry.create({
    data: { itemId, quantity: quantity ?? 1 },
    include: { item: true },
  });
});

server.get("/shopping-lists", async () =>
  prisma.shoppingList.findMany({
    include: { entries: { include: { item: true } } },
    orderBy: { createdAt: "desc" },
  }),
);

server.post("/shopping-lists", async (request, reply) => {
  const { name } = (request.body ?? {}) as { name?: string };

  if (!name || !name.trim()) {
    return reply.code(400).send({ error: "List name is required" });
  }

  return prisma.shoppingList.create({
    data: { name: name.trim() },
    include: { entries: { include: { item: true } } },
  });
});

server.post("/shopping-list-entries", async (request, reply) => {
  const { shoppingListId, itemId, quantity, checked } = (request.body ??
    {}) as {
    shoppingListId?: string;
    itemId?: string;
    quantity?: number;
    checked?: boolean;
  };

  if (!shoppingListId || !itemId) {
    return reply
      .code(400)
      .send({ error: "shoppingListId and itemId are required" });
  }

  return prisma.shoppingListEntry.create({
    data: {
      shoppingListId,
      itemId,
      quantity: quantity ?? 1,
      checked: checked ?? false,
    },
    include: { item: true },
  });
});

server.patch("/shopping-list-entries/:id", async (request, reply) => {
  const { id } = request.params as { id: string };
  const { checked } = (request.body ?? {}) as { checked?: boolean };

  if (typeof checked !== "boolean") {
    return reply.code(400).send({ error: "checked must be a boolean" });
  }

  return prisma.shoppingListEntry.update({
    where: { id },
    data: { checked },
    include: { item: true },
  });
});

server.get("/recipes", async () =>
  prisma.recipe.findMany({
    include: { ingredients: { include: { item: true } } },
    orderBy: { createdAt: "desc" },
  }),
);

server.post("/recipes", async (request, reply) => {
  const { title, instructions, servings } = (request.body ?? {}) as {
    title?: string;
    instructions?: string;
    servings?: number;
  };

  if (!title || !instructions) {
    return reply
      .code(400)
      .send({ error: "title and instructions are required" });
  }

  return prisma.recipe.create({
    data: {
      title: title.trim(),
      instructions: instructions.trim(),
      servings: servings ?? 2,
    },
    include: { ingredients: { include: { item: true } } },
  });
});

server.post("/recipes/:recipeId/ingredients", async (request, reply) => {
  const { recipeId } = request.params as { recipeId: string };
  const { itemId, quantity } = (request.body ?? {}) as {
    itemId?: string;
    quantity?: number;
  };

  if (!itemId) {
    return reply.code(400).send({ error: "itemId is required" });
  }

  return prisma.recipeIngredient.create({
    data: {
      recipeId,
      itemId,
      quantity: quantity ?? 1,
    },
    include: { item: true },
  });
});

const port = Number(process.env.PORT ?? 4000);

try {
  await server.listen({ port, host: "0.0.0.0" });
  console.log(`Server listening on http://localhost:${port}`);
} catch (error) {
  console.error(error);
  process.exit(1);
}
