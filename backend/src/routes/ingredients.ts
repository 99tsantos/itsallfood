import type { FastifyInstance } from "fastify";
import { normalizeName } from "../lib/normalizeName.js";
import { prisma } from "../lib/prisma.js";

const isUniqueViolation = (error: unknown) =>
  error instanceof Error &&
  "code" in error &&
  (error as { code: string }).code === "P2002";

type IngredientPriceInput = {
  supermarketId?: string;
  price?: number | string;
};

export const parsePriceValue = (value: unknown): number | null => {
  if (typeof value !== "string" && typeof value !== "number") return null;
  const normalized = String(value).trim().replace(",", ".");
  if (!normalized) return null;
  const parsed = Number(normalized);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : null;
};

const normalizePriceInputs = (prices: IngredientPriceInput[] | undefined) => {
  const entries: Array<{ supermarketId: string; price: number }> = [];

  for (const item of prices ?? []) {
    const supermarketId = item.supermarketId?.trim();
    const numericPrice = parsePriceValue(item.price);

    if (!supermarketId || numericPrice === null) {
      continue;
    }

    entries.push({ supermarketId, price: numericPrice });
  }

  return entries;
};

const PRICE_INCLUDE = {
  prices: { include: { supermarket: true }, orderBy: { updatedAt: "desc" } },
} as const;
const FULL_INCLUDE = {
  prices: { include: { supermarket: true }, orderBy: { updatedAt: "desc" } },
  categoryRef: true,
} as const;

export async function ingredientsRoutes(server: FastifyInstance) {
  server.get("/ingredients", async () =>
    prisma.ingredient.findMany({
      orderBy: { updatedAt: "desc" },
      include: FULL_INCLUDE,
    }),
  );

  server.get("/ingredients/:id", async (request, reply) => {
    const { id } = request.params as { id: string };

    const ingredient = await prisma.ingredient.findUnique({
      where: { id },
      include: FULL_INCLUDE,
    });

    if (!ingredient) {
      return reply.code(404).send({ error: "Ingredient not found" });
    }

    return ingredient;
  });

  server.get("/ingredients/:id/prices", async (request, reply) => {
    const { id } = request.params as { id: string };

    const ingredient = await prisma.ingredient.findUnique({
      where: { id },
      include: PRICE_INCLUDE,
    });

    if (!ingredient) {
      return reply.code(404).send({ error: "Ingredient not found" });
    }

    return ingredient.prices;
  });

  server.put(
    "/ingredients/:id/prices/:supermarketId",
    async (request, reply) => {
      const { id, supermarketId } = request.params as {
        id: string;
        supermarketId: string;
      };
      const { price } = (request.body ?? {}) as { price?: number | string };
      const parsedPrice = parsePriceValue(price);
      const normalizedSupermarketId = supermarketId.trim();

      if (!normalizedSupermarketId || parsedPrice === null) {
        return reply
          .code(400)
          .send({ error: "A valid supermarket and price are required" });
      }

      const ingredient = await prisma.ingredient.findUnique({ where: { id } });
      if (!ingredient) {
        return reply.code(404).send({ error: "Ingredient not found" });
      }

      const supermarket = await prisma.supermarket.findUnique({
        where: { id: normalizedSupermarketId },
      });
      if (!supermarket) {
        return reply.code(400).send({ error: "Invalid supermarket" });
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
    },
  );

  server.post("/ingredients", async (request, reply) => {
    const { name, unit, categoryId, prices } = (request.body ?? {}) as {
      name?: string;
      unit?: string | null;
      categoryId?: string | null;
      prices?: IngredientPriceInput[];
    };

    const normalizedName = name?.trim();

    if (!normalizedName) {
      return reply.code(400).send({ error: "Name is required" });
    }

    if (categoryId) {
      const categoryRow = await prisma.category.findUnique({
        where: { id: categoryId },
      });
      if (categoryRow?.type !== "INGREDIENT") {
        return reply.code(400).send({ error: "invalid category" });
      }
    }

    const nameKey = normalizeName(normalizedName);

    const existingIngredient = await prisma.ingredient.findUnique({
      where: { nameKey },
    });

    if (existingIngredient) {
      return reply.code(409).send({
        error: "Ingredient already exists",
      });
    }

    const normalizedPrices = normalizePriceInputs(prices);

    try {
      const createdIngredient = await prisma.$transaction(async (tx) => {
        const ingredient = await tx.ingredient.create({
          data: {
            name: normalizedName,
            nameKey,
            unit: unit?.trim() || null,
            categoryId: categoryId || null,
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
        where: { id: createdIngredient.id },
        include: FULL_INCLUDE,
      });
    } catch (error) {
      if (isUniqueViolation(error)) {
        return reply.code(409).send({ error: "Ingredient already exists" });
      }
      throw error;
    }
  });

  server.patch("/ingredients/:id", async (request, reply) => {
    const { id } = request.params as { id: string };
    const { name, unit, categoryId, prices } = (request.body ?? {}) as {
      name?: string;
      unit?: string | null;
      categoryId?: string | null;
      prices?: IngredientPriceInput[];
    };

    const existingIngredient = await prisma.ingredient.findUnique({
      where: { id },
      include: { prices: true },
    });
    if (!existingIngredient) {
      return reply.code(404).send({ error: "Ingredient not found" });
    }

    if (categoryId !== undefined && categoryId !== null) {
      const categoryRow = await prisma.category.findUnique({
        where: { id: categoryId },
      });
      if (categoryRow?.type !== "INGREDIENT") {
        return reply.code(400).send({ error: "invalid category" });
      }
    }

    const nextName = name?.trim();
    const nextNameKey = nextName ? normalizeName(nextName) : undefined;
    if (nextNameKey && nextNameKey !== existingIngredient.nameKey) {
      const duplicateIngredient = await prisma.ingredient.findUnique({
        where: { nameKey: nextNameKey },
      });

      if (duplicateIngredient) {
        return reply.code(409).send({
          error: "Ingredient already exists",
        });
      }
    }

    const normalizedPrices = normalizePriceInputs(prices);

    try {
      await prisma.$transaction(async (tx) => {
        await tx.ingredient.update({
          where: { id },
          data: {
            name: nextName || existingIngredient.name,
            nameKey: nextNameKey ?? existingIngredient.nameKey,
            unit:
              unit === undefined
                ? existingIngredient.unit
                : unit === null
                  ? null
                  : unit.trim() || null,
            categoryId:
              categoryId === undefined
                ? existingIngredient.categoryId
                : categoryId === null || categoryId === ""
                  ? null
                  : categoryId,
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
    } catch (error) {
      if (isUniqueViolation(error)) {
        return reply.code(409).send({ error: "Ingredient already exists" });
      }
      throw error;
    }

    return prisma.ingredient.findUnique({
      where: { id },
      include: FULL_INCLUDE,
    });
  });

  server.delete("/ingredients/:id", async (request, reply) => {
    const { id } = request.params as { id: string };

    await prisma.ingredient.delete({ where: { id } });
    return reply.code(204).send();
  });
}
