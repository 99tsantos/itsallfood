import type { FastifyInstance } from "fastify";
import { z } from "zod";

import { currencySchema, MAX_MINOR } from "../lib/currency.js";
import { normalizeNote, noteSchema } from "../lib/entryValidation.js";
import { prisma } from "../lib/prisma.js";

// Monthly window key: "YYYY-MM", echoed back in the response. The server
// can't see the user's timezone, so the client sends its local month
// boundaries as `from`/`to` (ISO instants) — otherwise an evening expense on
// the last day of the month lands in the next month for anyone west of UTC.
// Without them (older app builds) the window falls back to UTC boundaries.
const monthSchema = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/);

// A local month plus DST shifts stays well inside 32 days.
const MAX_WINDOW_MS = 32 * 24 * 60 * 60 * 1000;

const listExpensesQuerySchema = z
  .object({
    month: monthSchema,
    from: z.iso.datetime({ offset: true }).optional(),
    to: z.iso.datetime({ offset: true }).optional(),
  })
  .refine((query) => (query.from === undefined) === (query.to === undefined), {
    message: "from and to must be sent together",
    path: ["to"],
  })
  .refine(
    (query) => {
      if (!query.from || !query.to) return true;
      const span = Date.parse(query.to) - Date.parse(query.from);
      return span > 0 && span <= MAX_WINDOW_MS;
    },
    { message: "to must be after from, within one month", path: ["to"] },
  );

const createExpenseSchema = z.object({
  amountMinor: z.number().int().positive().max(MAX_MINOR),
  currency: currencySchema,
  ingredientId: z.string().min(1).nullish(),
  supermarketId: z.string().min(1).nullish(),
  note: noteSchema,
});

const updateExpenseSchema = z
  .object({
    amountMinor: z.number().int().positive().max(MAX_MINOR).optional(),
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
    const { month, from, to } = listExpensesQuerySchema.parse(
      request.query ?? {},
    );
    const { start, end } =
      from && to
        ? { start: new Date(from), end: new Date(to) }
        : monthRange(month);

    const where = {
      userId: request.userId,
      spentAt: { gte: start, lt: end },
    };
    const [rows, totalsByCurrency] = await Promise.all([
      prisma.expense.findMany({
        where,
        include: EXPENSE_INCLUDE,
        orderBy: { spentAt: "desc" },
      }),
      prisma.expense.groupBy({
        by: ["currency"],
        where,
        _sum: { amountMinor: true },
      }),
    ]);

    return {
      month,
      totals: totalsByCurrency
        .map(({ currency, _sum }) => ({
          currency,
          totalMinor: _sum.amountMinor ?? 0,
        }))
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
