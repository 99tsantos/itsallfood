import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { currencySchema, MAX_MINOR } from "../lib/currency.js";
import { unitSchema } from "../lib/entryValidation.js";
import { normalizeName } from "../lib/normalizeName.js";
import {
  getCurrentPricesForIngredient,
  getLatestPricePerIngredient,
  logPriceObservation,
  packQuantityUnitRefine,
} from "../lib/prices.js";
import { prisma } from "../lib/prisma.js";

// A price observation: one row of what something actually cost at one store.
// Prices are append-only observations (see lib/prices.ts), not upserts —
// each write either logs a new row or returns today's identical one.
const priceObservationSchema = z
  .object({
    supermarketId: z.string().trim().min(1).max(100),
    priceMinor: z.number().int().min(0).max(MAX_MINOR),
    currency: currencySchema,
    packQty: z.number().positive().nullish(),
    packUnit: unitSchema,
    brand: z.string().trim().max(80).nullish(),
    isPromo: z.boolean().nullish(),
  })
  .refine(packQuantityUnitRefine, {
    message: "packUnit requires packQty",
    path: ["packUnit"],
  });

const observationData = (
  ingredientId: string,
  input: z.infer<typeof priceObservationSchema>,
) => ({
  ingredientId,
  supermarketId: input.supermarketId,
  priceMinor: input.priceMinor,
  currency: input.currency,
  packQty: input.packQty ?? null,
  packUnit: input.packUnit ?? null,
  brand: input.brand ?? null,
  isPromo: input.isPromo ?? null,
});

const ingredientFieldsSchema = z.object({
  name: z.string().trim().min(1).max(100),
  categoryId: z.string().min(1).nullish(),
  prices: z.array(priceObservationSchema).max(50).optional(),
  isStaple: z.boolean().optional(),
  stapleFloorQty: z.number().positive().nullish(),
  stapleFloorUnit: unitSchema,
});

// Floor unit only makes sense with a floor quantity (same rule as entry qty/unit).
const stapleFloorUnitRefine = (value: {
  stapleFloorQty?: number | null;
  stapleFloorUnit?: string | null;
}) => !(value.stapleFloorUnit != null && value.stapleFloorQty == null);

const createIngredientSchema = ingredientFieldsSchema.refine(
  stapleFloorUnitRefine,
  { message: "unit requires quantity", path: ["stapleFloorUnit"] },
);

// Refine is intentionally omitted here: a partial PATCH can't see the stored
// floor qty, so the merged check in the PATCH handler is the source of truth.
const updateIngredientSchema = ingredientFieldsSchema.partial();

const supermarketsBelongToUser = async (
  userId: string,
  prices: Array<{ supermarketId: string }>,
): Promise<boolean> => {
  const supermarketIds = [...new Set(prices.map((item) => item.supermarketId))];
  if (supermarketIds.length === 0) {
    return true;
  }

  const supermarkets = await prisma.supermarket.findMany({
    where: { userId, id: { in: supermarketIds } },
    select: { id: true },
  });

  return supermarkets.length === supermarketIds.length;
};

const PRICE_INCLUDE = {
  prices: {
    include: { supermarket: true },
    orderBy: { observedAt: "desc" },
  },
} as const;
const FULL_INCLUDE = {
  prices: {
    include: { supermarket: true },
    orderBy: { observedAt: "desc" },
  },
  categoryRef: true,
} as const;

export async function ingredientsRoutes(server: FastifyInstance) {
  // The whole catalog, uncapped: every typeahead filters this list on the
  // client, so a cap silently hides older ingredients (and "create" then
  // fails with a 409). Price history is left out — it grows without bound
  // and the detail page loads it from /ingredients/:id/prices.
  server.get("/ingredients", async (request) =>
    prisma.ingredient.findMany({
      where: { userId: request.userId },
      orderBy: { updatedAt: "desc" },
      include: { categoryRef: true },
    }),
  );

  // Purchase stats per ingredient for the Products sorts: how many finished
  // trips included it and when it was last bought. "Bought" means checked on
  // a completed list — unchecked rows can still sit on a completed list that
  // wasn't the current one. Never-bought ingredients are omitted.
  server.get("/ingredients/stats", async (request) => {
    const latestPrices = await getLatestPricePerIngredient(
      prisma,
      request.userId,
    );
    const bought = await prisma.shoppingListEntry.findMany({
      where: {
        checked: true,
        shoppingList: { userId: request.userId, completedAt: { not: null } },
      },
      select: {
        ingredientId: true,
        shoppingListId: true,
        shoppingList: { select: { completedAt: true } },
      },
    });

    const byIngredient = new Map<string, { trips: Set<string>; last: Date }>();
    for (const row of bought) {
      const completedAt = row.shoppingList.completedAt;
      if (!completedAt) continue;
      const stats = byIngredient.get(row.ingredientId);
      if (!stats) {
        byIngredient.set(row.ingredientId, {
          trips: new Set([row.shoppingListId]),
          last: completedAt,
        });
        continue;
      }
      // Distinct trips: nothing stops the same item appearing twice on a list.
      stats.trips.add(row.shoppingListId);
      if (completedAt > stats.last) stats.last = completedAt;
    }

    const priceById = new Map(
      latestPrices.map((row) => [
        row.ingredientId,
        { priceMinor: row.priceMinor, currency: row.currency },
      ]),
    );
    const ids = new Set([...byIngredient.keys(), ...priceById.keys()]);

    return [...ids].map((ingredientId) => {
      const stats = byIngredient.get(ingredientId);
      return {
        ingredientId,
        boughtCount: stats?.trips.size ?? 0,
        lastBoughtAt: stats?.last.toISOString() ?? null,
        lastPrice: priceById.get(ingredientId) ?? null,
      };
    });
  });

  server.get("/ingredients/:id", async (request, reply) => {
    const { id } = request.params as { id: string };

    const ingredient = await prisma.ingredient.findFirst({
      where: { id, userId: request.userId },
      include: FULL_INCLUDE,
    });

    if (!ingredient) {
      return reply.code(404).send({ error: "Ingredient not found" });
    }

    return ingredient;
  });

  server.get("/ingredients/:id/prices", async (request, reply) => {
    const { id } = request.params as { id: string };

    const ingredient = await prisma.ingredient.findFirst({
      where: { id, userId: request.userId },
      include: PRICE_INCLUDE,
    });

    if (!ingredient) {
      return reply.code(404).send({ error: "Ingredient not found" });
    }

    return ingredient.prices;
  });

  server.get("/ingredients/:id/prices/current", async (request, reply) => {
    const { id } = request.params as { id: string };

    const ingredient = await prisma.ingredient.findFirst({
      where: { id, userId: request.userId },
    });
    if (!ingredient) {
      return reply.code(404).send({ error: "Ingredient not found" });
    }
    return getCurrentPricesForIngredient(prisma, id);
  });

  // Insert-only price logging. A same-day identical observation returns the
  // existing row (dedupe lives in lib/prices.ts) instead of raising a conflict.
  server.post("/ingredients/:id/prices", async (request, reply) => {
    const { id } = request.params as { id: string };
    const parsedInput = priceObservationSchema.parse(request.body ?? {});

    const ingredient = await prisma.ingredient.findFirst({
      where: { id, userId: request.userId },
    });
    if (!ingredient) {
      return reply.code(404).send({ error: "Ingredient not found" });
    }

    if (
      !(await supermarketsBelongToUser(request.userId, [
        { supermarketId: parsedInput.supermarketId },
      ]))
    ) {
      return reply.code(400).send({ error: "invalid supermarket" });
    }

    const observation = await prisma.$transaction(async (tx) =>
      logPriceObservation(tx, observationData(id, parsedInput), new Date()),
    );

    return prisma.ingredientPrice.findUnique({
      where: { id: observation.id },
      include: { supermarket: true },
    });
  });

  // Removes one mistyped observation. "Current price" is derived at read time
  // (lib/prices.ts), so the previous observation for that store/pack/brand
  // simply becomes current again; nothing else references a price row.
  server.delete("/ingredients/:id/prices/:priceId", async (request, reply) => {
    const { id, priceId } = request.params as {
      id: string;
      priceId: string;
    };

    const { count } = await prisma.ingredientPrice.deleteMany({
      where: {
        id: priceId,
        ingredientId: id,
        ingredient: { userId: request.userId },
      },
    });
    if (count === 0) {
      return reply.code(404).send({ error: "Price not found" });
    }

    return reply.code(204).send();
  });

  server.post("/ingredients", async (request, reply) => {
    const {
      name,
      categoryId,
      prices,
      isStaple,
      stapleFloorQty,
      stapleFloorUnit,
    } = createIngredientSchema.parse(request.body ?? {});

    const normalizedName = name.trim();

    if (categoryId) {
      const categoryRow = await prisma.category.findFirst({
        where: { id: categoryId, userId: request.userId },
      });
      if (categoryRow?.type !== "INGREDIENT") {
        return reply.code(400).send({ error: "invalid category" });
      }
    }

    const nameKey = normalizeName(normalizedName);

    const existingIngredient = await prisma.ingredient.findFirst({
      where: { userId: request.userId, nameKey },
    });

    if (existingIngredient) {
      return reply.code(409).send({
        error: "Ingredient already exists",
      });
    }

    const normalizedPrices = prices ?? [];

    if (!(await supermarketsBelongToUser(request.userId, normalizedPrices))) {
      return reply.code(400).send({ error: "invalid supermarket" });
    }

    const createdIngredient = await prisma.$transaction(async (tx) => {
      const ingredient = await tx.ingredient.create({
        data: {
          userId: request.userId,
          name: normalizedName,
          nameKey,
          categoryId: categoryId || null,
          isStaple: isStaple ?? false,
          stapleFloorQty: stapleFloorQty ?? null,
          stapleFloorUnit: stapleFloorUnit ?? null,
        },
      });

      for (const observationInput of normalizedPrices) {
        await logPriceObservation(
          tx,
          observationData(ingredient.id, observationInput),
          new Date(),
        );
      }

      return ingredient;
    });

    return prisma.ingredient.findUnique({
      where: { id: createdIngredient.id, userId: request.userId },
      include: FULL_INCLUDE,
    });
  });

  server.patch("/ingredients/:id", async (request, reply) => {
    const { id } = request.params as { id: string };
    const {
      name,
      categoryId,
      prices,
      isStaple,
      stapleFloorQty,
      stapleFloorUnit,
    } = updateIngredientSchema.parse(request.body ?? {});

    const existingIngredient = await prisma.ingredient.findFirst({
      where: { id, userId: request.userId },
    });
    if (!existingIngredient) {
      return reply.code(404).send({ error: "Ingredient not found" });
    }

    if (categoryId !== undefined && categoryId !== null) {
      const categoryRow = await prisma.category.findFirst({
        where: { id: categoryId, userId: request.userId },
      });
      if (categoryRow?.type !== "INGREDIENT") {
        return reply.code(400).send({ error: "invalid category" });
      }
    }

    const nextName = name?.trim();
    const nextNameKey = nextName ? normalizeName(nextName) : undefined;
    if (nextNameKey && nextNameKey !== existingIngredient.nameKey) {
      const duplicateIngredient = await prisma.ingredient.findFirst({
        where: { userId: request.userId, nameKey: nextNameKey },
      });

      if (duplicateIngredient) {
        return reply.code(409).send({
          error: "Ingredient already exists",
        });
      }
    }

    const normalizedPrices = prices ?? [];

    if (!(await supermarketsBelongToUser(request.userId, normalizedPrices))) {
      return reply.code(400).send({ error: "invalid supermarket" });
    }

    const nextStapleFloorQty =
      stapleFloorQty === undefined
        ? existingIngredient.stapleFloorQty
        : stapleFloorQty;
    const nextStapleFloorUnit =
      stapleFloorUnit === undefined
        ? existingIngredient.stapleFloorUnit
        : stapleFloorUnit;
    if (nextStapleFloorUnit != null && nextStapleFloorQty == null) {
      return reply.code(400).send({ error: "unit requires quantity" });
    }

    await prisma.$transaction(async (tx) => {
      await tx.ingredient.update({
        where: { id, userId: request.userId },
        data: {
          name: nextName || existingIngredient.name,
          nameKey: nextNameKey ?? existingIngredient.nameKey,
          categoryId:
            categoryId === undefined
              ? existingIngredient.categoryId
              : categoryId === null || categoryId === ""
                ? null
                : categoryId,
          // Note: turning isStaple off does not clear the floor values; they are
          // simply ignored while the ingredient isn't a staple (avoids data loss).
          isStaple:
            isStaple === undefined ? existingIngredient.isStaple : isStaple,
          stapleFloorQty: nextStapleFloorQty,
          stapleFloorUnit: nextStapleFloorUnit,
        },
      });

      for (const observationInput of normalizedPrices) {
        await logPriceObservation(
          tx,
          observationData(id, observationInput),
          new Date(),
        );
      }
    });

    return prisma.ingredient.findUnique({
      where: { id, userId: request.userId },
      include: FULL_INCLUDE,
    });
  });

  // Deleting an ingredient takes its price history, pantry rows and shopping
  // list rows (current and past trips) with it; ledger expenses keep their
  // amount and just lose the link (onDelete: SetNull). Recipes are the one
  // thing that blocks it: silently dropping a line from a recipe would change
  // the recipe, so the user has to remove it there first.
  server.delete("/ingredients/:id", async (request, reply) => {
    const { id } = request.params as { id: string };

    const ingredient = await prisma.ingredient.findFirst({
      where: { id, userId: request.userId },
    });
    if (!ingredient) {
      return reply.code(404).send({ error: "Ingredient not found" });
    }

    const recipeCount = await prisma.recipeIngredient.count({
      where: { ingredientId: id },
    });
    if (recipeCount > 0) {
      return reply.code(409).send({
        error: `this ingredient is used in ${recipeCount} ${
          recipeCount === 1 ? "recipe" : "recipes"
        }`,
      });
    }

    await prisma.$transaction(async (tx) => {
      await tx.ingredientPrice.deleteMany({ where: { ingredientId: id } });
      await tx.pantryEntry.deleteMany({
        where: { ingredientId: id, userId: request.userId },
      });
      await tx.shoppingListEntry.deleteMany({
        where: { ingredientId: id, shoppingList: { userId: request.userId } },
      });
      // If a recipe picked it up since the count above, the FK (RESTRICT)
      // fails this delete and the whole transaction rolls back.
      await tx.ingredient.delete({ where: { id, userId: request.userId } });
    });
    return reply.code(204).send();
  });
}
