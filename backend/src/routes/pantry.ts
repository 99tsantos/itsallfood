import type { FastifyInstance } from "fastify";
import { prisma } from "../lib/prisma.js";

export async function pantryRoutes(server: FastifyInstance) {
  server.get("/pantry", async () =>
    prisma.pantryEntry.findMany({
      include: { item: true },
      orderBy: { addedAt: "desc" },
    }),
  );

  server.get("/pantry/:id", async (request, reply) => {
    const { id } = request.params as { id: string };

    const entry = await prisma.pantryEntry.findUnique({
      where: { id },
      include: { item: true },
    });

    if (!entry) {
      return reply.code(404).send({ error: "Pantry entry not found" });
    }

    return entry;
  });

  server.post("/pantry", async (request, reply) => {
    const { itemId, quantity } = (request.body ?? {}) as {
      itemId?: string;
      quantity?: number;
    };

    if (!itemId) {
      return reply.code(400).send({ error: "itemId is required" });
    }

    return prisma.pantryEntry.create({
      data: { itemId, quantity: quantity ?? 1 },
      include: { item: true },
    });
  });

  server.patch("/pantry/:id", async (request, reply) => {
    const { id } = request.params as { id: string };
    const { quantity } = (request.body ?? {}) as { quantity?: number };

    if (typeof quantity !== "number") {
      return reply.code(400).send({ error: "quantity must be a number" });
    }

    const existingEntry = await prisma.pantryEntry.findUnique({
      where: { id },
    });
    if (!existingEntry) {
      return reply.code(404).send({ error: "Pantry entry not found" });
    }

    return prisma.pantryEntry.update({
      where: { id },
      data: { quantity },
      include: { item: true },
    });
  });

  server.delete("/pantry/:id", async (request, reply) => {
    const { id } = request.params as { id: string };

    try {
      await prisma.pantryEntry.delete({ where: { id } });
      return reply.code(204).send();
    } catch {
      return reply.code(404).send({ error: "Pantry entry not found" });
    }
  });
}
