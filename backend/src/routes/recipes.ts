import type { FastifyInstance } from "fastify";
import { prisma } from "../lib/prisma.js";

export async function recipesRoutes(server: FastifyInstance) {
  server.get("/recipes", async () =>
    prisma.recipe.findMany({
      include: { ingredients: { include: { ingredient: true } } },
      orderBy: { createdAt: "desc" },
    }),
  );

  server.get("/recipes/:id", async (request, reply) => {
    const { id } = request.params as { id: string };

    const recipe = await prisma.recipe.findUnique({
      where: { id },
      include: { ingredients: { include: { ingredient: true } } },
    });

    if (!recipe) {
      return reply.code(404).send({ error: "Recipe not found" });
    }

    return recipe;
  });

  server.post("/recipes", async (request, reply) => {
    const { title, instructions, servings } = (request.body ?? {}) as {
      title?: string;
      instructions?: string;
      servings?: number;
    };

    if (!title || !title.trim()) {
      return reply.code(400).send({ error: "title is required" });
    }

    if (!instructions || !instructions.trim()) {
      return reply.code(400).send({ error: "instructions are required" });
    }

    return prisma.recipe.create({
      data: {
        title: title.trim(),
        instructions: instructions.trim(),
        servings: servings ?? 2,
      },
      include: { ingredients: { include: { ingredient: true } } },
    });
  });

  server.patch("/recipes/:id", async (request, reply) => {
    const { id } = request.params as { id: string };
    const { title, instructions, servings } = (request.body ?? {}) as {
      title?: string;
      instructions?: string;
      servings?: number;
    };

    const existingRecipe = await prisma.recipe.findUnique({ where: { id } });
    if (!existingRecipe) {
      return reply.code(404).send({ error: "Recipe not found" });
    }

    return prisma.recipe.update({
      where: { id },
      data: {
        title:
          title === undefined
            ? existingRecipe.title
            : title.trim() || existingRecipe.title,
        instructions:
          instructions === undefined
            ? existingRecipe.instructions
            : instructions.trim() || existingRecipe.instructions,
        servings: servings ?? existingRecipe.servings,
      },
      include: { ingredients: { include: { ingredient: true } } },
    });
  });

  server.delete("/recipes/:id", async (request, reply) => {
    const { id } = request.params as { id: string };

    try {
      await prisma.recipe.delete({ where: { id } });
      return reply.code(204).send();
    } catch {
      return reply.code(404).send({ error: "Recipe not found" });
    }
  });

  server.post("/recipes/:recipeId/ingredients", async (request, reply) => {
    const { recipeId } = request.params as { recipeId: string };
    const { ingredientId, quantity } = (request.body ?? {}) as {
      ingredientId?: string;
      quantity?: number;
    };

    if (!ingredientId) {
      return reply.code(400).send({ error: "ingredientId is required" });
    }

    return prisma.recipeIngredient.create({
      data: {
        recipeId,
        ingredientId,
        quantity: quantity ?? 1,
      },
      include: { ingredient: true },
    });
  });

  server.patch("/recipe-ingredients/:id", async (request, reply) => {
    const { id } = request.params as { id: string };
    const { quantity } = (request.body ?? {}) as { quantity?: number };

    if (typeof quantity !== "number") {
      return reply.code(400).send({ error: "quantity must be a number" });
    }

    const existingIngredient = await prisma.recipeIngredient.findUnique({
      where: { id },
    });

    if (!existingIngredient) {
      return reply.code(404).send({ error: "Recipe ingredient not found" });
    }

    return prisma.recipeIngredient.update({
      where: { id },
      data: { quantity },
      include: { ingredient: true },
    });
  });

  server.delete("/recipe-ingredients/:id", async (request, reply) => {
    const { id } = request.params as { id: string };

    try {
      await prisma.recipeIngredient.delete({ where: { id } });
      return reply.code(204).send();
    } catch {
      return reply.code(404).send({ error: "Recipe ingredient not found" });
    }
  });
}
