import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { prisma } from "../lib/prisma.js";

const createPantryEntrySchema = z.object({
  ingredientId: z.string().min(1),
  quantity: z.number().positive().default(1),
});

const updatePantryEntrySchema = z.object({
  quantity: z.number().positive(),
});

export async function pantryRoutes(server: FastifyInstance) {
  server.get("/pantry", async () =>
    prisma.pantryEntry.findMany({
      include: { ingredient: true },
      orderBy: { addedAt: "desc" },
    }),
  );

  server.get("/pantry/:id", async (request, reply) => {
    const { id } = request.params as { id: string };

    const entry = await prisma.pantryEntry.findUnique({
      where: { id },
      include: { ingredient: true },
    });

    if (!entry) {
      return reply.code(404).send({ error: "Pantry entry not found" });
    }

    return entry;
  });

  server.post("/pantry", async (request) => {
    const { ingredientId, quantity } = createPantryEntrySchema.parse(
      request.body ?? {},
    );

    return prisma.pantryEntry.create({
      data: { ingredientId, quantity },
      include: { ingredient: true },
    });
  });

  server.patch("/pantry/:id", async (request, reply) => {
    const { id } = request.params as { id: string };
    const { quantity } = updatePantryEntrySchema.parse(request.body ?? {});

    const existingEntry = await prisma.pantryEntry.findUnique({
      where: { id },
    });
    if (!existingEntry) {
      return reply.code(404).send({ error: "Pantry entry not found" });
    }

    return prisma.pantryEntry.update({
      where: { id },
      data: { quantity },
      include: { ingredient: true },
    });
  });

  server.delete("/pantry/:id", async (request, reply) => {
    const { id } = request.params as { id: string };

    await prisma.pantryEntry.delete({ where: { id } });
    return reply.code(204).send();
  });
}
