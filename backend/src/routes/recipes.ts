import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { prisma } from "../lib/prisma.js";
import { Prisma } from "@prisma/client";

const createRecipeIngredientSchema = z.object({
  ingredientId: z.string().min(1),
  quantity: z.number().positive().default(1),
});

const updateRecipeIngredientSchema = z.object({
  quantity: z.number().positive(),
});

const stepInputSchema = z.object({
  text: z.string().trim().min(1).max(2000),
});

const recipeIngredientInputSchema = z.object({
  ingredientId: z.string().min(1),
  quantity: z.number().positive(),
});

const createRecipeSchema = z.object({
  title: z.string().trim().min(1).max(150),
  description: z.string().trim().max(1000).nullish(),
  imageUrl: z.string().trim().url().max(2000).nullish(),
  prepTimeMin: z.number().int().positive().nullish(),
  cookTimeMin: z.number().int().positive().nullish(),
  servings: z.number().int().positive().default(2),
  categoryId: z.string().min(1).nullish(),
  steps: z.array(stepInputSchema).min(1).max(50),
  ingredients: z.array(recipeIngredientInputSchema).max(50).optional(),
});

const updateRecipeSchema = createRecipeSchema.partial().extend({
  steps: z
    .array(stepInputSchema.extend({ id: z.string().optional() }))
    .min(1)
    .max(50)
    .optional(),
});

const recipeInclude = {
  ingredients: { include: { ingredient: true } },
  steps: { orderBy: { order: Prisma.SortOrder.asc } },
  category: true,
};

type RecipeIngredientInput = {
  ingredientId?: string;
  quantity?: number;
};

const validateRecipeIngredientInputs = async (
  ingredients: unknown,
): Promise<
  | { valid: false; error: string }
  | { valid: true; value: Array<{ ingredientId: string; quantity: number }> }
> => {
  if (!Array.isArray(ingredients)) {
    return { valid: false, error: "ingredients must be an array" };
  }

  const seenIngredientIds = new Set<string>();
  const normalized: Array<{ ingredientId: string; quantity: number }> = [];

  for (const item of ingredients) {
    const ingredientId = (item as RecipeIngredientInput)?.ingredientId;
    const quantity = (item as RecipeIngredientInput)?.quantity ?? 1;

    if (!ingredientId) {
      return { valid: false, error: "ingredientId is required" };
    }

    if (
      typeof quantity !== "number" ||
      !Number.isFinite(quantity) ||
      quantity <= 0
    ) {
      return { valid: false, error: "quantity must be a number greater than 0" };
    }

    if (seenIngredientIds.has(ingredientId)) {
      return { valid: false, error: "duplicate ingredient in recipe" };
    }
    seenIngredientIds.add(ingredientId);

    const ingredient = await prisma.ingredient.findUnique({
      where: { id: ingredientId },
    });
    if (!ingredient) {
      return { valid: false, error: "ingredient not found" };
    }

    normalized.push({ ingredientId, quantity });
  }

  return { valid: true, value: normalized };
};

export async function recipesRoutes(server: FastifyInstance) {
  server.get("/recipes", async () =>
    prisma.recipe.findMany({
      include: recipeInclude,
      orderBy: { createdAt: "desc" },
      take: 50,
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
      ingredients,
    } = createRecipeSchema.parse(request.body ?? {});

    if (categoryId) {
      const category = await prisma.category.findUnique({
        where: { id: categoryId },
      });
      if (!category || category.type !== "RECIPE") {
        return reply.code(400).send({ error: "invalid category" });
      }
    }

    let normalizedIngredients:
      | Array<{ ingredientId: string; quantity: number }>
      | undefined;
    if (ingredients !== undefined) {
      const result = await validateRecipeIngredientInputs(ingredients);
      if (!result.valid) {
        return reply.code(400).send({ error: result.error });
      }
      normalizedIngredients = result.value;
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
        ingredients: normalizedIngredients
          ? { create: normalizedIngredients }
          : undefined,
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
      ingredients,
    } = updateRecipeSchema.parse(request.body ?? {});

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

    let normalizedIngredients:
      | Array<{ ingredientId: string; quantity: number }>
      | undefined;
    if (ingredients !== undefined) {
      const result = await validateRecipeIngredientInputs(ingredients);
      if (!result.valid) {
        return reply.code(400).send({ error: result.error });
      }
      normalizedIngredients = result.value;
    }

    return prisma.recipe.update({
      where: { id },
      data: {
        title: title === undefined ? existingRecipe.title : title.trim(),
        description:
          description === undefined
            ? existingRecipe.description
            : description?.trim() || null,
        imageUrl:
          imageUrl === undefined
            ? existingRecipe.imageUrl
            : imageUrl?.trim() || null,
        prepTimeMin:
          prepTimeMin === undefined
            ? existingRecipe.prepTimeMin
            : prepTimeMin ?? null,
        cookTimeMin:
          cookTimeMin === undefined
            ? existingRecipe.cookTimeMin
            : cookTimeMin ?? null,
        servings: servings === undefined ? existingRecipe.servings : servings,
        categoryId:
          categoryId === undefined
            ? existingRecipe.categoryId
            : categoryId || null,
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
        ingredients:
          normalizedIngredients !== undefined
            ? {
                deleteMany: {},
                create: normalizedIngredients,
              }
            : undefined,
      },
      include: recipeInclude,
    });
  });

  server.delete("/recipes/:id", async (request, reply) => {
    const { id } = request.params as { id: string };

    await prisma.recipe.delete({ where: { id } });
    return reply.code(204).send();
  });

  server.post("/recipes/:recipeId/ingredients", async (request) => {
    const { recipeId } = request.params as { recipeId: string };
    const { ingredientId, quantity } = createRecipeIngredientSchema.parse(
      request.body ?? {},
    );

    return prisma.recipeIngredient.create({
      data: {
        recipeId,
        ingredientId,
        quantity,
      },
      include: { ingredient: true },
    });
  });

  server.patch("/recipe-ingredients/:id", async (request, reply) => {
    const { id } = request.params as { id: string };
    const { quantity } = updateRecipeIngredientSchema.parse(
      request.body ?? {},
    );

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

    await prisma.recipeIngredient.delete({ where: { id } });
    return reply.code(204).send();
  });
}