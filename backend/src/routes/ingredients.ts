import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { prisma } from "../lib/prisma.js";
import { normalizeName } from "../lib/normalizeName.js";
import { unitSchema } from "../lib/entryValidation.js";

const priceInputSchema = z.object({
  supermarketId: z.string().trim().min(1).max(100),
  price: z.union([z.number(), z.string()]),
});

const ingredientFieldsSchema = z.object({
  name: z.string().trim().min(1).max(100),
  categoryId: z.string().min(1).nullish(),
  prices: z.array(priceInputSchema).max(50).optional(),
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

const priceBodySchema = z.object({
  price: z.union([z.number(), z.string()]),
});

export const parsePriceValue = (value: unknown): number | null => {
  if (typeof value !== "string" && typeof value !== "number") return null;
  const normalized = String(value).trim().replace(",", ".");
  if (!normalized) return null;
  const parsed = Number(normalized);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : null;
};

const normalizePriceInputsStrict = (
  prices: Array<{ supermarketId: string; price: number | string }> | undefined,
):
  | { valid: true; value: Array<{ supermarketId: string; price: number }> }
  | { valid: false; error: string } => {
  const entries: Array<{ supermarketId: string; price: number }> = [];

  for (const item of prices ?? []) {
    const supermarketId = item.supermarketId.trim();
    const numericPrice = parsePriceValue(item.price);

    if (!supermarketId || numericPrice === null) {
      return { valid: false, error: "invalid price entry" };
    }

    entries.push({ supermarketId, price: numericPrice });
  }

  return { valid: true, value: entries };
};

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
  prices: { include: { supermarket: true }, orderBy: { updatedAt: "desc" } },
} as const;
const FULL_INCLUDE = {
  prices: { include: { supermarket: true }, orderBy: { updatedAt: "desc" } },
  categoryRef: true,
} as const;

export async function ingredientsRoutes(server: FastifyInstance) {
  server.get("/ingredients", async (request) =>
    prisma.ingredient.findMany({
      where: { userId: request.userId },
      orderBy: { updatedAt: "desc" },
      include: FULL_INCLUDE,
      take: 50,
    }),
  );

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

  server.put("/ingredients/:id/prices/:supermarketId", async (request, reply) => {
    const { id, supermarketId } = request.params as {
      id: string;
      supermarketId: string;
    };
    const { price } = priceBodySchema.parse(request.body ?? {});
    const parsedPrice = parsePriceValue(price);
    const normalizedSupermarketId = supermarketId.trim();

    if (!normalizedSupermarketId || parsedPrice === null) {
      return reply
        .code(400)
        .send({ error: "A valid supermarket and price are required" });
    }

    const ingredient = await prisma.ingredient.findFirst({
      where: { id, userId: request.userId },
    });
    if (!ingredient) {
      return reply.code(404).send({ error: "Ingredient not found" });
    }

    const supermarket = await prisma.supermarket.findFirst({
      where: { id: normalizedSupermarketId, userId: request.userId },
    });
    if (!supermarket) {
      return reply.code(400).send({ error: "invalid supermarket" });
    }

    return prisma.ingredientPrice.upsert({
      where: {
        ingredientId_supermarketId: {
          ingredientId: id,
          supermarketId: normalizedSupermarketId,
        },
      },
      update: { price: parsedPrice },
      create: {
        ingredientId: id,
        supermarketId: normalizedSupermarketId,
        price: parsedPrice,
      },
    });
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
      if (!categoryRow || categoryRow.type !== "INGREDIENT") {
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

    const priceResult = normalizePriceInputsStrict(prices);
    if (!priceResult.valid) {
      return reply.code(400).send({ error: priceResult.error });
    }
    const normalizedPrices = priceResult.value;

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

      if (normalizedPrices.length > 0) {
        for (const { supermarketId, price } of normalizedPrices) {
          await tx.ingredientPrice.upsert({
            where: {
              ingredientId_supermarketId: {
                ingredientId: ingredient.id,
                supermarketId,
              },
            },
            update: { price },
            create: { ingredientId: ingredient.id, supermarketId, price },
          });
        }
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
      include: { prices: true },
    });
    if (!existingIngredient) {
      return reply.code(404).send({ error: "Ingredient not found" });
    }

    if (categoryId !== undefined && categoryId !== null) {
      const categoryRow = await prisma.category.findFirst({
        where: { id: categoryId, userId: request.userId },
      });
      if (!categoryRow || categoryRow.type !== "INGREDIENT") {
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

    const priceResult = normalizePriceInputsStrict(prices);
    if (!priceResult.valid) {
      return reply.code(400).send({ error: priceResult.error });
    }
    const normalizedPrices = priceResult.value;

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

      for (const { supermarketId, price } of normalizedPrices) {
        await tx.ingredientPrice.upsert({
          where: {
            ingredientId_supermarketId: {
              ingredientId: id,
              supermarketId,
            },
          },
          update: { price },
          create: { ingredientId: id, supermarketId, price },
        });
      }
    });

    return prisma.ingredient.findUnique({
      where: { id, userId: request.userId },
      include: FULL_INCLUDE,
    });
  });

  server.delete("/ingredients/:id", async (request, reply) => {
    const { id } = request.params as { id: string };

    await prisma.ingredient.delete({ where: { id, userId: request.userId } });
    return reply.code(204).send();
  });
}
