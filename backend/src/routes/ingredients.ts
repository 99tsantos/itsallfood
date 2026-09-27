import type { FastifyInstance } from "fastify";
import { prisma } from "../lib/prisma.js";

type IngredientPriceInput = {
  supermarket?: string;
  price?: number | string;
};

const normalizePriceInputs = (
  prices: IngredientPriceInput[] | undefined,
  fallbackPriceValue?: number | null,
  fallbackSupermarketValue?: string | null,
) => {
  const entries: Array<{ supermarket: string; price: number }> = [];

  for (const item of prices ?? []) {
    const supermarket = item.supermarket?.trim();
    const numericPrice = Number(item.price);

    if (!supermarket || !Number.isFinite(numericPrice)) {
      continue;
    }

    entries.push({ supermarket, price: numericPrice });
  }

  const normalizedFallbackSupermarket = fallbackSupermarketValue?.trim();
  const fallbackNumber =
    typeof fallbackPriceValue === "number" ? fallbackPriceValue : null;

  if (
    normalizedFallbackSupermarket &&
    fallbackNumber !== null &&
    Number.isFinite(fallbackNumber)
  ) {
    entries.push({
      supermarket: normalizedFallbackSupermarket,
      price: fallbackNumber,
    });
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
    const parsedPrice = Number(price);
    const normalizedSupermarket = supermarket.trim();

    if (!normalizedSupermarket || !Number.isFinite(parsedPrice)) {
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
    const { name, unit, category, price, supermarket, prices } =
      (request.body ?? {}) as {
        name?: string;
        unit?: string;
        category?: string;
        price?: number | null;
        supermarket?: string | null;
        prices?: IngredientPriceInput[];
      };

    const normalizedName = name?.trim();

    if (!normalizedName) {
      return reply.code(400).send({ error: "Name is required" });
    }

    const existingIngredient = await prisma.ingredient.findFirst({
      where: {
        name: {
          equals: normalizedName,
          mode: "insensitive",
        },
      },
    });

    if (existingIngredient) {
      return reply.code(409).send({
        error: "Ingredient already exists",
      });
    }

    const createdIngredient = await prisma.ingredient.create({
      data: {
        name: normalizedName,
        unit: unit?.trim() || null,
        category: category?.trim() || null,
      },
      include: { prices: { orderBy: { supermarket: "asc" } } },
    });

    const normalizedPrices = normalizePriceInputs(
      prices,
      price ?? null,
      supermarket ?? null,
    );

    if (normalizedPrices.length > 0) {
      await saveIngredientPrices(createdIngredient.id, normalizedPrices);
    }

    return prisma.ingredient.findUnique({
      where: { id: createdIngredient.id },
      include: { prices: { orderBy: { supermarket: "asc" } } },
    });
  });

  server.patch("/ingredients/:id", async (request, reply) => {
    const { id } = request.params as { id: string };
    const { name, unit, category, price, supermarket, prices } =
      (request.body ?? {}) as {
        name?: string;
        unit?: string;
        category?: string;
        price?: number | null;
        supermarket?: string | null;
        prices?: IngredientPriceInput[];
      };

    const existingIngredient = await prisma.ingredient.findUnique({
      where: { id },
      include: { prices: true },
    });
    if (!existingIngredient) {
      return reply.code(404).send({ error: "Ingredient not found" });
    }

    const nextName = name?.trim();
    if (nextName && nextName !== existingIngredient.name) {
      const duplicateIngredient = await prisma.ingredient.findFirst({
        where: {
          name: {
            equals: nextName,
            mode: "insensitive",
          },
          id: {
            not: id,
          },
        },
      });

      if (duplicateIngredient) {
        return reply.code(409).send({
          error: "Ingredient already exists",
        });
      }
    }

    const updatedIngredient = await prisma.ingredient.update({
      where: { id },
      data: {
        name: nextName || existingIngredient.name,
        unit:
          unit === undefined ? existingIngredient.unit : unit.trim() || null,
        category:
          category === undefined
            ? existingIngredient.category
            : category.trim() || null,
      },
      include: { prices: { orderBy: { supermarket: "asc" } } },
    });

    const normalizedPrices = normalizePriceInputs(
      prices,
      price ?? null,
      supermarket ?? null,
    );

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
      return reply.code(400).send({
        error:
          "Ingredient could not be deleted because it is still linked to other data.",
      });
    }
  });
}
