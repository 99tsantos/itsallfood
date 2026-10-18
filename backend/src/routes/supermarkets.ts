import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { prisma } from "../lib/prisma.js";
import { normalizeName } from "../lib/normalizeName.js";

const createSupermarketSchema = z.object({
  name: z.string().trim().min(1).max(80),
});

const updateSupermarketSchema = z.object({
  name: z.string().trim().min(1).max(80),
});

export async function supermarketsRoutes(server: FastifyInstance) {
  server.get("/supermarkets", async () =>
    prisma.supermarket.findMany({
      orderBy: { name: "asc" },
    }),
  );

  server.post("/supermarkets", async (request, reply) => {
    const { name } = createSupermarketSchema.parse(request.body ?? {});

    const trimmedName = name.trim();
    const nameKey = normalizeName(trimmedName);

    const existing = await prisma.supermarket.findUnique({
      where: { nameKey },
    });
    if (existing) {
      return reply.code(409).send({ error: "supermarket already exists" });
    }

    return await prisma.supermarket.create({
      data: {
        name: trimmedName,
        nameKey,
      },
    });
  });

  server.patch("/supermarkets/:id", async (request, reply) => {
    const { id } = request.params as { id: string };
    const { name } = updateSupermarketSchema.parse(request.body ?? {});

    const trimmedName = name.trim();

    const existing = await prisma.supermarket.findUnique({ where: { id } });
    if (!existing) {
      return reply.code(404).send({ error: "Supermarket not found" });
    }

    const nameKey = normalizeName(trimmedName);

    const duplicate = await prisma.supermarket.findUnique({
      where: { nameKey },
    });
    if (duplicate && duplicate.id !== id) {
      return reply.code(409).send({ error: "supermarket already exists" });
    }

    return prisma.supermarket.update({
      where: { id },
      data: { name: trimmedName, nameKey },
    });
  });

  server.delete("/supermarkets/:id", async (request, reply) => {
    const { id } = request.params as { id: string };

    await prisma.supermarket.delete({ where: { id } });
    return reply.code(204).send();
  });
}
