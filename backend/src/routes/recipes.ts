import type { FastifyInstance } from "fastify";
import { prisma } from "../lib/prisma.js";
import { Prisma } from "@prisma/client";

const recipeInclude = {
  ingredients: { include: { ingredient: true } },
  steps: { orderBy: { order: Prisma.SortOrder.asc } },
  category: true,
};

export async function recipesRoutes(server: FastifyInstance) {
  server.get("/recipes", async () =>
    prisma.recipe.findMany({
      include: recipeInclude,
      orderBy: { createdAt: "desc" },
    })
  );

  server.get("/recipes/:id", async (request, reply) => {
    const { id } = request.params as { id: string };

    const recipe = await prisma.recipe.findUnique({
      where: { id },
      include: recipeInclude,
    });

    if (!recipe) {
      return reply.code(404).send({ error: "Recipe not found" });
    }

    return recipe;
  });

  server.post("/recipes", async (request, reply) => {
    const {
      title,
      description,
      imageUrl,
      prepTimeMin,
      cookTimeMin,
      servings,
      categoryId,
      steps,
    } = (request.body ?? {}) as {
      title?: string;
      description?: string;
      imageUrl?: string;
      prepTimeMin?: number;
      cookTimeMin?: number;
      servings?: number;
      categoryId?: string;
      steps?: { text: string }[];
    };

    if (!title || !title.trim()) {
      return reply.code(400).send({ error: "title is required" });
    }

    if (!steps || steps.length === 0) {
      return reply.code(400).send({ error: "at least one step is required" });
    }

    for (const step of steps) {
      if (!step.text || !step.text.trim()) {
        return reply.code(400).send({ error: "step text cannot be empty" });
      }
    }

    if (categoryId) {
      const category = await prisma.category.findUnique({
        where: { id: categoryId },
      });
      if (!category || category.type !== "RECIPE") {
        return reply.code(400).send({ error: "invalid category" });
      }
    }

    return prisma.recipe.create({
      data: {
        title: title.trim(),
        description: description?.trim() || null,
        imageUrl: imageUrl?.trim() || null,
        prepTimeMin: prepTimeMin ?? null,
        cookTimeMin: cookTimeMin ?? null,
        servings: servings ?? 2,
        categoryId: categoryId || null,
        steps: {
          create: steps.map((step, index) => ({
            text: step.text.trim(),
            order: index,
          })),
        },
      },
      include: recipeInclude,
    });
  });

  server.patch("/recipes/:id", async (request, reply) => {
    const { id } = request.params as { id: string };
    const {
      title,
      description,
      imageUrl,
      prepTimeMin,
      cookTimeMin,
      servings,
      categoryId,
      steps,
    } = (request.body ?? {}) as {
      title?: string;
      description?: string;
      imageUrl?: string;
      prepTimeMin?: number;
      cookTimeMin?: number;
      servings?: number;
      categoryId?: string | null;
      steps?: { id?: string; text: string }[];
    };

    const existingRecipe = await prisma.recipe.findUnique({ where: { id } });
    if (!existingRecipe) {
      return reply.code(404).send({ error: "Recipe not found" });
    }

    if (categoryId) {
      const category = await prisma.category.findUnique({
        where: { id: categoryId },
      });
      if (!category || category.type !== "RECIPE") {
        return reply.code(400).send({ error: "invalid category" });
      }
    }

    return prisma.recipe.update({
      where: { id },
      data: {
        title: title?.trim() ?? existingRecipe.title,
        description: description?.trim() ?? existingRecipe.description,
        imageUrl: imageUrl?.trim() ?? existingRecipe.imageUrl,
        prepTimeMin: prepTimeMin ?? existingRecipe.prepTimeMin,
        cookTimeMin: cookTimeMin ?? existingRecipe.cookTimeMin,
        servings: servings ?? existingRecipe.servings,
        categoryId: categoryId ?? existingRecipe.categoryId,
        steps:
          steps !== undefined
            ? {
                deleteMany: {},
                create: steps.map((step, index) => ({
                  text: step.text.trim(),
                  order: index,
                })),
              }
            : undefined,
      },
      include: recipeInclude,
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