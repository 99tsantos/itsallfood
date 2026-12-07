import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { normalizeName } from "../lib/normalizeName.js";
import { prisma } from "../lib/prisma.js";

const CATEGORY_TYPES = ["INGREDIENT", "RECIPE"] as const;

const categoryQuerySchema = z.object({
  type: z.enum(CATEGORY_TYPES).optional(),
});

const createCategorySchema = z.object({
  name: z.string().trim().min(1).max(80),
  type: z.enum(CATEGORY_TYPES),
});

const updateCategorySchema = z
  .object({
    name: z.string().trim().min(1).max(80).optional(),
    isNonFood: z.boolean().optional(),
  })
  .refine(
    (value) => value.name !== undefined || value.isNonFood !== undefined,
    {
      message: "name or isNonFood is required",
    },
  );

export async function categoriesRoutes(server: FastifyInstance) {
  server.get("/categories", async (request) => {
    const { type } = categoryQuerySchema.parse(request.query);
    return prisma.category.findMany({
      where: type
        ? { userId: request.userId, type }
        : { userId: request.userId },
      orderBy: { name: "asc" },
    });
  });

  server.post("/categories", async (request, reply) => {
    const { name, type } = createCategorySchema.parse(request.body ?? {});

    const trimmedName = name.trim();
    const nameKey = normalizeName(trimmedName);

    const existing = await prisma.category.findFirst({
      where: { userId: request.userId, type, nameKey },
    });
    if (existing) {
      return reply.code(409).send({ error: "category already exists" });
    }

    return await prisma.category.create({
      data: {
        userId: request.userId,
        name: trimmedName,
        nameKey,
        type,
      },
    });
  });

  server.patch("/categories/:id", async (request, reply) => {
    const { id } = request.params as { id: string };
    const { name, isNonFood } = updateCategorySchema.parse(request.body ?? {});

    const existing = await prisma.category.findFirst({
      where: { id, userId: request.userId },
    });
    if (!existing) {
      return reply.code(404).send({ error: "Category not found" });
    }

    if (isNonFood !== undefined && existing.type !== "INGREDIENT") {
      return reply
        .code(400)
        .send({ error: "isNonFood only applies to ingredient categories" });
    }

    let nameData: { name: string; nameKey: string } | undefined;
    if (name !== undefined) {
      const trimmedName = name.trim();
      const nameKey = normalizeName(trimmedName);

      const duplicate = await prisma.category.findFirst({
        where: {
          userId: request.userId,
          type: existing.type,
          nameKey,
        },
      });
      if (duplicate && duplicate.id !== id) {
        return reply.code(409).send({ error: "category already exists" });
      }
      nameData = { name: trimmedName, nameKey };
    }

    return prisma.category.update({
      where: { id, userId: request.userId },
      data: {
        ...nameData,
        ...(isNonFood !== undefined ? { isNonFood } : {}),
      },
    });
  });

  server.delete("/categories/:id", async (request, reply) => {
    const { id } = request.params as { id: string };

    await prisma.category.delete({ where: { id, userId: request.userId } });
    return reply.code(204).send();
  });
}
