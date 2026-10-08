import type { FastifyInstance } from "fastify";
import { prisma } from "../lib/prisma.js";
import { normalizeName } from "../lib/normalizeName.js";

export async function supermarketsRoutes(server: FastifyInstance) {
  server.get("/supermarkets", async () =>
    prisma.supermarket.findMany({
      orderBy: { name: "asc" },
    }),
  );

  server.post("/supermarkets", async (request, reply) => {
    const { name } = (request.body ?? {}) as {
      name?: string;
    };

    if (!name || !name.trim()) {
      return reply.code(400).send({ error: "name is required" });
    }

    const trimmedName = name.trim();
    const nameKey = normalizeName(trimmedName);

    const existing = await prisma.supermarket.findUnique({
      where: { nameKey },
    });
    if (existing) {
      return reply.code(409).send({ error: "supermarket already exists" });
    }

    try {
      return await prisma.supermarket.create({
        data: {
          name: trimmedName,
          nameKey,
        },
      });
    } catch (error: unknown) {
      if (
        error instanceof Error &&
        "code" in error &&
        (error as { code: string }).code === "P2002"
      ) {
        return reply.code(409).send({ error: "supermarket already exists" });
      }
      throw error;
    }
  });

  server.patch("/supermarkets/:id", async (request, reply) => {
    const { id } = request.params as { id: string };
    const { name } = (request.body ?? {}) as { name?: string };

    const trimmedName = name?.trim();
    if (!trimmedName) {
      return reply.code(400).send({ error: "name is required" });
    }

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
