import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { normalizeName } from "../lib/normalizeName.js";
import { prisma } from "../lib/prisma.js";

const createSupermarketSchema = z.object({
  name: z.string().trim().min(1).max(80),
});

const updateSupermarketSchema = z.object({
  name: z.string().trim().min(1).max(80),
});

export async function supermarketsRoutes(server: FastifyInstance) {
  server.get("/supermarkets", async (request) =>
    prisma.supermarket.findMany({
      where: { userId: request.userId },
      orderBy: { name: "asc" },
    }),
  );

  server.post("/supermarkets", async (request, reply) => {
    const { name } = createSupermarketSchema.parse(request.body ?? {});

    const trimmedName = name.trim();
    const nameKey = normalizeName(trimmedName);

    const existing = await prisma.supermarket.findFirst({
      where: { userId: request.userId, nameKey },
    });
    if (existing) {
      return reply.code(409).send({ error: "supermarket already exists" });
    }

    return await prisma.supermarket.create({
      data: {
        userId: request.userId,
        name: trimmedName,
        nameKey,
      },
    });
  });

  server.patch("/supermarkets/:id", async (request, reply) => {
    const { id } = request.params as { id: string };
    const { name } = updateSupermarketSchema.parse(request.body ?? {});

    const trimmedName = name.trim();

    const existing = await prisma.supermarket.findFirst({
      where: { id, userId: request.userId },
    });
    if (!existing) {
      return reply.code(404).send({ error: "Supermarket not found" });
    }

    const nameKey = normalizeName(trimmedName);

    const duplicate = await prisma.supermarket.findFirst({
      where: { userId: request.userId, nameKey },
    });
    if (duplicate && duplicate.id !== id) {
      return reply.code(409).send({ error: "supermarket already exists" });
    }

    return prisma.supermarket.update({
      where: { id, userId: request.userId },
      data: { name: trimmedName, nameKey },
    });
  });

  server.delete("/supermarkets/:id", async (request, reply) => {
    const { id } = request.params as { id: string };

    const supermarket = await prisma.supermarket.findFirst({
      where: { id, userId: request.userId },
    });
    if (!supermarket) {
      return reply.code(404).send({ error: "Supermarket not found" });
    }

    // Price observations are ledger evidence: deleting the store would orphan
    // them, so report a readable 409 instead of a generic FK error.
    const priceCount = await prisma.ingredientPrice.count({
      where: { supermarketId: id },
    });
    if (priceCount > 0) {
      return reply.code(409).send({
        error: `this store has ${priceCount} logged ${
          priceCount === 1 ? "price" : "prices"
        }`,
      });
    }

    await prisma.supermarket.delete({
      where: { id, userId: request.userId },
    });
    return reply.code(204).send();
  });
}
