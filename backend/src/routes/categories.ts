import type { FastifyInstance } from "fastify";
import { normalizeName } from "../lib/normalizeName.js";
import { prisma } from "../lib/prisma.js";

const CATEGORY_TYPES = ["INGREDIENT", "RECIPE"] as const;
type CategoryType = (typeof CATEGORY_TYPES)[number];

export async function categoriesRoutes(server: FastifyInstance) {
  server.get("/categories", async (request) => {
    const { type } = request.query as { type?: CategoryType };
    const where =
      type && (CATEGORY_TYPES as readonly string[]).includes(type)
        ? { type }
        : undefined;
    return prisma.category.findMany({
      where,
      orderBy: { name: "asc" },
    });
  });

  server.post("/categories", async (request, reply) => {
    const { name, type } = (request.body ?? {}) as {
      name?: string;
      type?: string;
    };

    if (!name?.trim()) {
      return reply.code(400).send({ error: "name is required" });
    }

    const trimmedName = name.trim();
    const nameKey = normalizeName(trimmedName);

    if (!type || !(CATEGORY_TYPES as readonly string[]).includes(type)) {
      return reply
        .code(400)
        .send({ error: "type must be INGREDIENT or RECIPE" });
    }

    const existing = await prisma.category.findUnique({
      where: { type_nameKey: { type: type as CategoryType, nameKey } },
    });
    if (existing) {
      return reply.code(409).send({ error: "category already exists" });
    }

    try {
      return await prisma.category.create({
        data: {
          name: trimmedName,
          nameKey,
          type: type as CategoryType,
        },
      });
    } catch (error: unknown) {
      if (
        error instanceof Error &&
        "code" in error &&
        (error as { code: string }).code === "P2002"
      ) {
        return reply.code(409).send({ error: "category already exists" });
      }
      throw error;
    }
  });

  server.patch("/categories/:id", async (request, reply) => {
    const { id } = request.params as { id: string };
    const { name } = (request.body ?? {}) as { name?: string };

    const trimmedName = name?.trim();
    if (!trimmedName) {
      return reply.code(400).send({ error: "name is required" });
    }

    const existing = await prisma.category.findUnique({ where: { id } });
    if (!existing) {
      return reply.code(404).send({ error: "Category not found" });
    }

    const nameKey = normalizeName(trimmedName);

    const duplicate = await prisma.category.findUnique({
      where: { type_nameKey: { type: existing.type, nameKey } },
    });
    if (duplicate && duplicate.id !== id) {
      return reply.code(409).send({ error: "category already exists" });
    }

    return prisma.category.update({
      where: { id },
      data: { name: trimmedName, nameKey },
    });
  });

  server.delete("/categories/:id", async (request, reply) => {
    const { id } = request.params as { id: string };

    await prisma.category.delete({ where: { id } });
    return reply.code(204).send();
  });
}
