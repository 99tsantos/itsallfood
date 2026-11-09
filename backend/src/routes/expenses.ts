import type { FastifyInstance } from "fastify";
import { z } from "zod";

import { currencySchema } from "../lib/currency.js";
import { noteSchema, normalizeNote } from "../lib/entryValidation.js";
import { prisma } from "../lib/prisma.js";

// Monthly window key: "YYYY-MM". The month range itself is UTC-first-day
// boundaries — enough for a ledger, and the response echoes the month back so
// the client doesn't re-derive it.
const monthSchema = z.string().regex(/^\d{4}-\d{2}$/);

const listExpensesQuerySchema = z.object({
  month: monthSchema,
});

const createExpenseSchema = z.object({
  amountMinor: z.number().int().positive(),
  currency: currencySchema,
  ingredientId: z.string().min(1).nullish(),
  supermarketId: z.string().min(1).nullish(),
  note: noteSchema,
});

const updateExpenseSchema = z
  .object({
    amountMinor: z.number().int().positive().optional(),
    currency: currencySchema.optional(),
    ingredientId: z.string().min(1).nullish(),
    supermarketId: z.string().min(1).nullish(),
    note: noteSchema,
  })
  .refine(
    (body) =>
      body.amountMinor !== undefined ||
      body.currency !== undefined ||
      body.ingredientId !== undefined ||
      body.supermarketId !== undefined ||
      body.note !== undefined,
    { message: "nothing to update" },
  );

const MONTHLY_ROW_LIMIT = 500;

// Names only: the ledger shows "what and where", never recipe-style detail.
const EXPENSE_INCLUDE = {
  ingredient: { select: { name: true } },
  supermarket: { select: { name: true } },
  shoppingList: { select: { name: true } },
} as const;

const monthRange = (month: string) => {
  const [year, monthIndex] = month.split("-").map(Number);
  return {
    start: new Date(Date.UTC(year, monthIndex - 1, 1)),
    end: new Date(Date.UTC(year, monthIndex, 1)),
  };
};

export async function expenseRoutes(server: FastifyInstance) {
  server.get("/expenses", async (request) => {
    const { month } = listExpensesQuerySchema.parse(request.query ?? {});
    const { start, end } = monthRange(month);

    const rows = await prisma.expense.findMany({
      where: {
        userId: request.userId,
        spentAt: { gte: start, lt: end },
      },
      include: EXPENSE_INCLUDE,
      orderBy: { spentAt: "desc" },
      take: MONTHLY_ROW_LIMIT,
    });

    // Honest totals: one sum per currency, never FX-converted.
    const totalsByCurrency = new Map<string, number>();
    for (const row of rows) {
      totalsByCurrency.set(
        row.currency,
        (totalsByCurrency.get(row.currency) ?? 0) + row.amountMinor,
      );
    }

    return {
      month,
      totals: [...totalsByCurrency.entries()]
        .map(([currency, totalMinor]) => ({ currency, totalMinor }))
        .sort((a, b) => a.currency.localeCompare(b.currency)),
      rows,
    };
  });

  // One-line add: "I grabbed X for €Y". Today-only (spentAt set here), source
  // forced to MANUAL — ESTIMATE rows only ever come from list completion.
  server.post("/expenses", async (request, reply) => {
    const { amountMinor, currency, ingredientId, supermarketId, note } =
      createExpenseSchema.parse(request.body ?? {});

    if (ingredientId) {
      const ingredient = await prisma.ingredient.findFirst({
        where: { id: ingredientId, userId: request.userId },
      });
      if (!ingredient) {
        return reply.code(400).send({ error: "invalid ingredient" });
      }
    }

    if (supermarketId) {
      const supermarket = await prisma.supermarket.findFirst({
        where: { id: supermarketId, userId: request.userId },
      });
      if (!supermarket) {
        return reply.code(400).send({ error: "Invalid supermarket" });
      }
    }

    return prisma.expense.create({
      data: {
        userId: request.userId,
        amountMinor,
        currency,
        spentAt: new Date(),
        source: "MANUAL",
        ingredientId: ingredientId ?? null,
        supermarketId: supermarketId ?? null,
        note: normalizeNote(note) ?? null,
      },
      include: EXPENSE_INCLUDE,
    });
  });

  server.patch("/expenses/:id", async (request, reply) => {
    const { id } = request.params as { id: string };
    const { amountMinor, currency, ingredientId, supermarketId, note } =
      updateExpenseSchema.parse(request.body ?? {});

    const existingExpense = await prisma.expense.findFirst({
      where: { id, userId: request.userId },
    });
    if (!existingExpense) {
      return reply.code(404).send({ error: "Expense not found" });
    }
    if (existingExpense.source !== "MANUAL") {
      // ESTIMATE rows are ledger evidence backed by the shopping-list
      // snapshot; editing them would desync the two.
      return reply.code(409).send({ error: "Estimated expenses are locked" });
    }

    if (ingredientId) {
      const ingredient = await prisma.ingredient.findFirst({
        where: { id: ingredientId, userId: request.userId },
      });
      if (!ingredient) {
        return reply.code(400).send({ error: "invalid ingredient" });
      }
    }

    if (supermarketId) {
      const supermarket = await prisma.supermarket.findFirst({
        where: { id: supermarketId, userId: request.userId },
      });
      if (!supermarket) {
        return reply.code(400).send({ error: "Invalid supermarket" });
      }
    }

    return prisma.expense.update({
      where: { id },
      data: {
        ...(amountMinor !== undefined ? { amountMinor } : {}),
        ...(currency !== undefined ? { currency } : {}),
        ...(ingredientId !== undefined
          ? { ingredientId: ingredientId ?? null }
          : {}),
        ...(supermarketId !== undefined
          ? { supermarketId: supermarketId ?? null }
          : {}),
        ...(note !== undefined ? { note: normalizeNote(note) } : {}),
      },
      include: EXPENSE_INCLUDE,
    });
  });

  server.delete("/expenses/:id", async (request, reply) => {
    const { id } = request.params as { id: string };

    const existingExpense = await prisma.expense.findFirst({
      where: { id, userId: request.userId },
    });
    if (!existingExpense) {
      return reply.code(404).send({ error: "Expense not found" });
    }
    if (existingExpense.source !== "MANUAL") {
      return reply.code(409).send({ error: "Estimated expenses are locked" });
    }

    await prisma.expense.delete({ where: { id } });
    return reply.code(204).send();
  });
}
