import type { FastifyInstance } from "fastify";
import { prisma } from "../lib/prisma.js";

export async function ingredientsRoutes(server: FastifyInstance) {
  server.get("/ingredients", async () =>
    prisma.ingredient.findMany({ orderBy: { updatedAt: "desc" } }),
  );

  server.get("/ingredients/:id", async (request, reply) => {
    const { id } = request.params as { id: string };

    const ingredient = await prisma.ingredient.findUnique({ where: { id } });

    if (!ingredient) {
      return reply.code(404).send({ error: "Ingredient not found" });
    }

    return ingredient;
  });

  server.post("/ingredients", async (request, reply) => {
    const { name, unit, category, price, supermarket } = (request.body ??
      {}) as {
      name?: string;
      unit?: string;
      category?: string;
      price?: number | null;
      supermarket?: string | null;
    };

    if (!name || !name.trim()) {
      return reply.code(400).send({ error: "Name is required" });
    }

    return prisma.ingredient.create({
      data: {
        name: name.trim(),
        unit: unit?.trim() || null,
        category: category?.trim() || null,
        price: typeof price === "number" ? price : null,
        supermarket: supermarket?.trim() || null,
      },
    });
  });

  server.patch("/ingredients/:id", async (request, reply) => {
    const { id } = request.params as { id: string };
    const { name, unit, category, price, supermarket } = (request.body ??
      {}) as {
      name?: string;
      unit?: string;
      category?: string;
      price?: number | null;
      supermarket?: string | null;
    };

    const existingIngredient = await prisma.ingredient.findUnique({
      where: { id },
    });
    if (!existingIngredient) {
      return reply.code(404).send({ error: "Ingredient not found" });
    }

    return prisma.ingredient.update({
      where: { id },
      data: {
        name: name?.trim() || existingIngredient.name,
        unit:
          unit === undefined ? existingIngredient.unit : unit.trim() || null,
        category:
          category === undefined
            ? existingIngredient.category
            : category.trim() || null,
        price: price === undefined ? existingIngredient.price : price,
        supermarket:
          supermarket === undefined
            ? existingIngredient.supermarket
            : supermarket?.trim() || null,
      },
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
