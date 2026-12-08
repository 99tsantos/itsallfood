import { Prisma } from "@prisma/client";
import type { FastifyInstance } from "fastify";
import { z } from "zod";
import {
  entryQuantityUnitRefine,
  normalizeNote,
  noteSchema,
  quantitySchema,
  unitSchema,
} from "../lib/entryValidation.js";
import { prisma } from "../lib/prisma.js";

const createRecipeIngredientSchema = z
  .object({
    ingredientId: z.string().min(1),
    quantity: quantitySchema,
    unit: unitSchema,
    note: noteSchema,
  })
  .refine(entryQuantityUnitRefine, {
    message: "unit requires quantity",
    path: ["unit"],
  });

const updateRecipeIngredientSchema = z
  .object({
    quantity: quantitySchema,
    unit: unitSchema,
    note: noteSchema,
  })
  .refine(entryQuantityUnitRefine, {
    message: "unit requires quantity",
    path: ["unit"],
  });

const stepInputSchema = z.object({
  text: z.string().trim().min(1).max(2000),
});

const recipeIngredientInputSchema = z
  .object({
    ingredientId: z.string().min(1),
    quantity: quantitySchema,
    unit: unitSchema,
    note: noteSchema,
  })
  .refine(entryQuantityUnitRefine, {
    message: "unit requires quantity",
    path: ["unit"],
  });

// Caps keep a typo (or a script) from storing absurd values; the int column
// would otherwise take anything up to 2^31.
const MAX_MINUTES = 7 * 24 * 60; // a week, enough for long ferments
const MAX_SERVINGS = 100;

const createRecipeSchema = z.object({
  title: z.string().trim().min(1).max(150),
  description: z.string().trim().max(1000).nullish(),
  imageUrl: z.string().trim().url().max(2000).nullish(),
  // Import provenance: written by the import confirm flow, kept nullable
  // everywhere else ("adapted from" UI is later work).
  sourceUrl: z.string().trim().url().max(2000).nullish(),
  prepTimeMin: z.number().int().positive().max(MAX_MINUTES).nullish(),
  cookTimeMin: z.number().int().positive().max(MAX_MINUTES).nullish(),
  servings: z.number().int().positive().max(MAX_SERVINGS).default(2),
  categoryId: z.string().min(1).nullish(),
  steps: z.array(stepInputSchema).min(1).max(50),
  ingredients: z.array(recipeIngredientInputSchema).max(50).optional(),
});

const updateRecipeSchema = createRecipeSchema.partial().extend({
  // No default here: `.partial()` keeps create's `.default(2)`, so a PATCH
  // without servings would silently reset it to 2.
  servings: z.number().int().positive().max(MAX_SERVINGS).optional(),
  steps: z
    .array(stepInputSchema.extend({ id: z.string().optional() }))
    .min(1)
    .max(50)
    .optional(),
});

const recipeInclude = {
  // `id` breaks ties for rows written before `position` existed (cuids sort
  // by creation time).
  ingredients: {
    include: { ingredient: true },
    orderBy: [{ position: Prisma.SortOrder.asc }, { id: Prisma.SortOrder.asc }],
  },
  steps: { orderBy: { order: Prisma.SortOrder.asc } },
  category: true,
  _count: { select: { cookLogs: true } },
  cookLogs: { orderBy: { cookedAt: Prisma.SortOrder.desc }, take: 1 },
};

type RecipeIngredientInput = z.infer<typeof recipeIngredientInputSchema>;

type NormalizedRecipeIngredient = {
  ingredientId: string;
  quantity: number | null;
  unit: string | null;
  note: string | null;
  position: number;
};

// Shape checks (quantity > 0, known unit, unit requires quantity) already ran
// in recipeIngredientInputSchema; this only adds what Zod can't see:
// duplicates within the recipe and ownership, checked in one query.
const validateRecipeIngredientInputs = async (
  ingredients: RecipeIngredientInput[],
  userId: string,
): Promise<
  | { valid: false; error: string }
  | { valid: true; value: NormalizedRecipeIngredient[] }
> => {
  const ids = ingredients.map((input) => input.ingredientId);
  if (new Set(ids).size !== ids.length) {
    return { valid: false, error: "duplicate ingredient in recipe" };
  }

  if (ids.length > 0) {
    const owned = await prisma.ingredient.findMany({
      where: { id: { in: ids }, userId },
      select: { id: true },
    });
    if (owned.length !== ids.length) {
      return { valid: false, error: "ingredient not found" };
    }
  }

  return {
    valid: true,
    value: ingredients.map((input, index) => ({
      ingredientId: input.ingredientId,
      quantity: input.quantity ?? null,
      unit: input.unit ?? null,
      note: normalizeNote(input.note) ?? null,
      position: index,
    })),
  };
};

export async function recipesRoutes(server: FastifyInstance) {
  server.get("/recipes", async (request) =>
    prisma.recipe.findMany({
      where: { userId: request.userId },
      include: recipeInclude,
      // Uncapped: the hub filters/sorts client-side, so a cap hides recipes.
      orderBy: { createdAt: "desc" },
    }),
  );

  server.get("/recipes/:id", async (request, reply) => {
    const { id } = request.params as { id: string };

    const recipe = await prisma.recipe.findFirst({
      where: { id, userId: request.userId },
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
      sourceUrl,
      prepTimeMin,
      cookTimeMin,
      servings,
      categoryId,
      steps,
      ingredients,
    } = createRecipeSchema.parse(request.body ?? {});

    if (categoryId) {
      const category = await prisma.category.findFirst({
        where: { id: categoryId, userId: request.userId },
      });
      if (category?.type !== "RECIPE") {
        return reply.code(400).send({ error: "invalid category" });
      }
    }

    let normalizedIngredients: NormalizedRecipeIngredient[] | undefined;
    if (ingredients !== undefined) {
      const result = await validateRecipeIngredientInputs(
        ingredients,
        request.userId,
      );
      if (!result.valid) {
        return reply.code(400).send({ error: result.error });
      }
      normalizedIngredients = result.value;
    }

    return prisma.recipe.create({
      data: {
        userId: request.userId,
        title: title.trim(),
        description: description?.trim() || null,
        imageUrl: imageUrl?.trim() || null,
        sourceUrl: sourceUrl?.trim() || null,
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
      sourceUrl,
      prepTimeMin,
      cookTimeMin,
      servings,
      categoryId,
      steps,
      ingredients,
    } = updateRecipeSchema.parse(request.body ?? {});

    const existingRecipe = await prisma.recipe.findFirst({
      where: { id, userId: request.userId },
    });
    if (!existingRecipe) {
      return reply.code(404).send({ error: "Recipe not found" });
    }

    if (categoryId) {
      const category = await prisma.category.findFirst({
        where: { id: categoryId, userId: request.userId },
      });
      if (category?.type !== "RECIPE") {
        return reply.code(400).send({ error: "invalid category" });
      }
    }

    let normalizedIngredients: NormalizedRecipeIngredient[] | undefined;
    if (ingredients !== undefined) {
      const result = await validateRecipeIngredientInputs(
        ingredients,
        request.userId,
      );
      if (!result.valid) {
        return reply.code(400).send({ error: result.error });
      }
      normalizedIngredients = result.value;
    }

    return prisma.recipe.update({
      where: { id, userId: request.userId },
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
        sourceUrl:
          sourceUrl === undefined
            ? existingRecipe.sourceUrl
            : sourceUrl?.trim() || null,
        prepTimeMin:
          prepTimeMin === undefined
            ? existingRecipe.prepTimeMin
            : (prepTimeMin ?? null),
        cookTimeMin:
          cookTimeMin === undefined
            ? existingRecipe.cookTimeMin
            : (cookTimeMin ?? null),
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

    await prisma.recipe.delete({ where: { id, userId: request.userId } });
    return reply.code(204).send();
  });

  server.post("/recipes/:id/cook", async (request, reply) => {
    const { id } = request.params as { id: string };

    const recipe = await prisma.recipe.findFirst({
      where: { id, userId: request.userId },
    });
    if (!recipe) {
      return reply.code(404).send({ error: "Recipe not found" });
    }

    // Logging twice is allowed — it's history, not a counter.
    return prisma.cookLog.create({ data: { recipeId: id } });
  });

  server.post("/recipes/:recipeId/ingredients", async (request, reply) => {
    const { recipeId } = request.params as { recipeId: string };
    const { ingredientId, quantity, unit, note } =
      createRecipeIngredientSchema.parse(request.body ?? {});

    const recipe = await prisma.recipe.findFirst({
      where: { id: recipeId, userId: request.userId },
    });
    if (!recipe) {
      return reply.code(404).send({ error: "Recipe not found" });
    }

    const ingredient = await prisma.ingredient.findFirst({
      where: { id: ingredientId, userId: request.userId },
    });
    if (!ingredient) {
      return reply.code(400).send({ error: "invalid ingredient" });
    }

    const existing = await prisma.recipeIngredient.findUnique({
      where: { recipeId_ingredientId: { recipeId, ingredientId } },
    });
    if (existing) {
      return reply.code(409).send({ error: "Already exists" });
    }

    // A single added line goes to the end of the recipe.
    const position = await prisma.recipeIngredient.count({
      where: { recipeId },
    });

    return prisma.recipeIngredient.create({
      data: {
        recipeId,
        ingredientId,
        position,
        quantity: quantity ?? null,
        unit: unit ?? null,
        note: normalizeNote(note) ?? null,
      },
      include: { ingredient: true },
    });
  });

  server.patch("/recipe-ingredients/:id", async (request, reply) => {
    const { id } = request.params as { id: string };
    const { quantity, unit, note } = updateRecipeIngredientSchema.parse(
      request.body ?? {},
    );

    const existingIngredient = await prisma.recipeIngredient.findFirst({
      where: { id, recipe: { userId: request.userId } },
    });

    if (!existingIngredient) {
      return reply.code(404).send({ error: "Recipe ingredient not found" });
    }

    const nextQuantity =
      quantity === undefined ? existingIngredient.quantity : quantity;
    const nextUnit = unit === undefined ? existingIngredient.unit : unit;
    if (nextUnit != null && nextQuantity == null) {
      return reply.code(400).send({ error: "unit requires quantity" });
    }

    return prisma.recipeIngredient.update({
      where: { id, recipe: { userId: request.userId } },
      data: {
        ...(quantity !== undefined ? { quantity } : {}),
        ...(unit !== undefined ? { unit } : {}),
        ...(note !== undefined ? { note: normalizeNote(note) } : {}),
      },
      include: { ingredient: true },
    });
  });

  server.delete("/recipe-ingredients/:id", async (request, reply) => {
    const { id } = request.params as { id: string };

    const existingIngredient = await prisma.recipeIngredient.findFirst({
      where: { id, recipe: { userId: request.userId } },
    });
    if (!existingIngredient) {
      return reply.code(404).send({ error: "Recipe ingredient not found" });
    }

    await prisma.recipeIngredient.delete({ where: { id } });
    return reply.code(204).send();
  });
}
