import type { FastifyInstance } from "fastify";
import { prisma } from "../lib/prisma.js";
import { normalizeName } from "../lib/normalizeName.js";

const isUniqueViolation = (error: unknown) =>
  error instanceof Error &&
  "code" in error &&
  (error as { code: string }).code === "P2002";

type IngredientPriceInput = {
  supermarket?: string;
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
  const entries: Array<{ supermarket: string; price: number }> = [];

  for (const item of prices ?? []) {
    const supermarket = item.supermarket?.trim();
    const numericPrice = parsePriceValue(item.price);

    if (!supermarket || numericPrice === null) {
      continue;
    }

    entries.push({ supermarket, price: numericPrice });
  }

  return entries;
};

const saveIngredientPrices = async (
  ingredientId: string,
  prices: Array<{ supermarket: string; price: number }>,
) => {
  for (const { supermarket, price } of prices) {
    await prisma.ingredientPrice.upsert({
      where: {
        ingredientId_supermarket: {
          ingredientId,
          supermarket,
        },
      },
      update: { price },
      create: {
        ingredientId,
        supermarket,
        price,
      },
    });
  }
};

export async function ingredientsRoutes(server: FastifyInstance) {
  server.get("/ingredients", async () =>
    prisma.ingredient.findMany({
      orderBy: { updatedAt: "desc" },
      include: { prices: { orderBy: { supermarket: "asc" } } },
    }),
  );

  server.get("/ingredients/:id", async (request, reply) => {
    const { id } = request.params as { id: string };

    const ingredient = await prisma.ingredient.findUnique({
      where: { id },
      include: { prices: { orderBy: { supermarket: "asc" } } },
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
      include: { prices: { orderBy: { supermarket: "asc" } } },
    });

    if (!ingredient) {
      return reply.code(404).send({ error: "Ingredient not found" });
    }

    return ingredient.prices;
  });

  server.put("/ingredients/:id/prices/:supermarket", async (request, reply) => {
    const { id, supermarket } = request.params as {
      id: string;
      supermarket: string;
    };
    const { price } = (request.body ?? {}) as { price?: number | string };
    const parsedPrice = parsePriceValue(price);
    const normalizedSupermarket = supermarket.trim();

    if (!normalizedSupermarket || parsedPrice === null) {
      return reply
        .code(400)
        .send({ error: "A valid supermarket and price are required" });
    }

    const ingredient = await prisma.ingredient.findUnique({ where: { id } });
    if (!ingredient) {
      return reply.code(404).send({ error: "Ingredient not found" });
    }

    return prisma.ingredientPrice.upsert({
      where: {
        ingredientId_supermarket: {
          ingredientId: id,
          supermarket: normalizedSupermarket,
        },
      },
      update: { price: parsedPrice },
      create: {
        ingredientId: id,
        supermarket: normalizedSupermarket,
        price: parsedPrice,
      },
    });
  });

  server.post("/ingredients", async (request, reply) => {
    const { name, unit, category, categoryId, prices } =
      (request.body ?? {}) as {
        name?: string;
        unit?: string | null;
        category?: string | null;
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
      if (!categoryRow || categoryRow.type !== "INGREDIENT") {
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

    try {
      const createdIngredient = await prisma.ingredient.create({
        data: {
          name: normalizedName,
          nameKey,
          unit: unit?.trim() || null,
          category: category?.trim() || null,
          categoryId: categoryId || null,
        },
        include: { prices: { orderBy: { supermarket: "asc" } } },
      });

      const normalizedPrices = normalizePriceInputs(prices);

      if (normalizedPrices.length > 0) {
        await saveIngredientPrices(createdIngredient.id, normalizedPrices);
      }

      return prisma.ingredient.findUnique({
        where: { id: createdIngredient.id },
        include: { prices: { orderBy: { supermarket: "asc" } } },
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
    const { name, unit, category, categoryId, prices } =
      (request.body ?? {}) as {
        name?: string;
        unit?: string | null;
        category?: string | null;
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
      if (!categoryRow || categoryRow.type !== "INGREDIENT") {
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

    try {
      await prisma.ingredient.update({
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
          category:
            category === undefined
              ? existingIngredient.category
              : category === null
                ? null
                : category.trim() || null,
          categoryId:
            categoryId === undefined
              ? existingIngredient.categoryId
              : categoryId === null || categoryId === ""
                ? null
                : categoryId,
        },
        include: { prices: { orderBy: { supermarket: "asc" } } },
      });
    } catch (error) {
      if (isUniqueViolation(error)) {
        return reply.code(409).send({ error: "Ingredient already exists" });
      }
      throw error;
    }

    const normalizedPrices = normalizePriceInputs(prices);

    if (normalizedPrices.length > 0) {
      await saveIngredientPrices(id, normalizedPrices);
    }

    return prisma.ingredient.findUnique({
      where: { id },
      include: { prices: { orderBy: { supermarket: "asc" } } },
    });
  });

  server.delete("/ingredients/:id", async (request, reply) => {
    const { id } = request.params as { id: string };

    try {
      await prisma.ingredient.delete({ where: { id } });
      return reply.code(204).send();
    } catch (error) {
      if (
        error instanceof Error &&
        "code" in error &&
        (error as { code: string }).code === "P2025"
      ) {
        return reply.code(404).send({ error: "Ingredient not found" });
      }
      return reply.code(400).send({
        error:
          "Ingredient could not be deleted because it is still linked to other data.",
      });
    }
  });
}
