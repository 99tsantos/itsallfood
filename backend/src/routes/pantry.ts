import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { prisma } from "../lib/prisma.js";
import {
  entryQuantityUnitRefine,
  normalizeNote,
  noteSchema,
  unitSchema,
} from "../lib/entryValidation.js";

const createPantryEntrySchema = z
  .object({
    ingredientId: z.string().min(1),
    quantity: z.number().positive().nullish(),
    unit: unitSchema,
    note: noteSchema,
  })
  .refine(entryQuantityUnitRefine, {
    message: "unit requires quantity",
    path: ["unit"],
  });

const updatePantryEntrySchema = z
  .object({
    quantity: z.number().positive().nullish(),
    unit: unitSchema,
    note: noteSchema,
  })
  .refine(entryQuantityUnitRefine, {
    message: "unit requires quantity",
    path: ["unit"],
  });

const INGREDIENT_INCLUDE = { categoryRef: true } as const;

export async function pantryRoutes(server: FastifyInstance) {
  server.get("/pantry", async (request) =>
    prisma.pantryEntry.findMany({
      where: { userId: request.userId },
      include: { ingredient: { include: INGREDIENT_INCLUDE } },
      orderBy: { addedAt: "desc" },
    }),
  );

  server.get("/pantry/:id", async (request, reply) => {
    const { id } = request.params as { id: string };

    const entry = await prisma.pantryEntry.findFirst({
      where: { id, userId: request.userId },
      include: { ingredient: { include: INGREDIENT_INCLUDE } },
    });

    if (!entry) {
      return reply.code(404).send({ error: "Pantry entry not found" });
    }

    return entry;
  });

  server.post("/pantry", async (request, reply) => {
    const { ingredientId, quantity, unit, note } =
      createPantryEntrySchema.parse(request.body ?? {});

    const ingredient = await prisma.ingredient.findFirst({
      where: { id: ingredientId, userId: request.userId },
    });
    if (!ingredient) {
      return reply.code(400).send({ error: "invalid ingredient" });
    }

    return prisma.pantryEntry.create({
      data: {
        userId: request.userId,
        ingredientId,
        quantity: quantity ?? null,
        unit: unit ?? null,
        note: normalizeNote(note) ?? null,
      },
      include: { ingredient: { include: INGREDIENT_INCLUDE } },
    });
  });

  server.patch("/pantry/:id", async (request, reply) => {
    const { id } = request.params as { id: string };
    const { quantity, unit, note } = updatePantryEntrySchema.parse(
      request.body ?? {},
    );

    const existingEntry = await prisma.pantryEntry.findFirst({
      where: { id, userId: request.userId },
    });
    if (!existingEntry) {
      return reply.code(404).send({ error: "Pantry entry not found" });
    }

    const nextQuantity =
      quantity === undefined ? existingEntry.quantity : quantity;
    const nextUnit = unit === undefined ? existingEntry.unit : unit;
    if (nextUnit != null && nextQuantity == null) {
      return reply.code(400).send({ error: "unit requires quantity" });
    }

    return prisma.pantryEntry.update({
      where: { id, userId: request.userId },
      data: {
        ...(quantity !== undefined ? { quantity } : {}),
        ...(unit !== undefined ? { unit } : {}),
        ...(note !== undefined ? { note: normalizeNote(note) } : {}),
      },
      include: { ingredient: { include: INGREDIENT_INCLUDE } },
    });
  });

  server.delete("/pantry/:id", async (request, reply) => {
    const { id } = request.params as { id: string };

    await prisma.pantryEntry.delete({ where: { id, userId: request.userId } });
    return reply.code(204).send();
  });
}
