import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { prisma } from "../lib/prisma.js";
import { UNIT_LIST } from "../lib/units.js";

const unitSchema = z.enum(UNIT_LIST).nullish();
const noteSchema = z.string().trim().max(80).nullish();

const entryQuantityUnitRefine = (value: {
  quantity?: number | null;
  unit?: string | null;
}) => {
  if (value.unit != null && value.quantity == null) return false;
  return true;
};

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

const normalizeNote = (note: string | null | undefined) => {
  if (note === undefined) return undefined;
  if (note === null) return null;
  const trimmed = note.trim();
  return trimmed ? trimmed : null;
};

export async function pantryRoutes(server: FastifyInstance) {
  server.get("/pantry", async () =>
    prisma.pantryEntry.findMany({
      include: { ingredient: { include: INGREDIENT_INCLUDE } },
      orderBy: { addedAt: "desc" },
    }),
  );

  server.get("/pantry/:id", async (request, reply) => {
    const { id } = request.params as { id: string };

    const entry = await prisma.pantryEntry.findUnique({
      where: { id },
      include: { ingredient: { include: INGREDIENT_INCLUDE } },
    });

    if (!entry) {
      return reply.code(404).send({ error: "Pantry entry not found" });
    }

    return entry;
  });

  server.post("/pantry", async (request) => {
    const { ingredientId, quantity, unit, note } =
      createPantryEntrySchema.parse(request.body ?? {});

    return prisma.pantryEntry.create({
      data: {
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

    const existingEntry = await prisma.pantryEntry.findUnique({
      where: { id },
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
      where: { id },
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

    await prisma.pantryEntry.delete({ where: { id } });
    return reply.code(204).send();
  });
}
