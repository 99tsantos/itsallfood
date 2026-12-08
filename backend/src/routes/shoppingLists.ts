import type { Prisma } from "@prisma/client";
import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { MAX_MINOR } from "../lib/currency.js";
import {
  entryQuantityUnitRefine,
  normalizeNote,
  noteSchema,
  quantitySchema,
  unitSchema,
} from "../lib/entryValidation.js";
import {
  type CurrentPriceObservation,
  estimatePackCount,
  getCurrentPricesForIngredients,
  type NeededAmount,
  pickCheapestPriceObservation,
  pickLatestPriceObservation,
} from "../lib/prices.js";
import { prisma } from "../lib/prisma.js";
import { toBaseQuantity } from "../lib/units.js";

const createShoppingListEntrySchema = z
  .object({
    shoppingListId: z.string().min(1),
    ingredientId: z.string().min(1),
    quantity: quantitySchema,
    unit: unitSchema,
    note: noteSchema,
  })
  .refine(entryQuantityUnitRefine, {
    message: "unit requires quantity",
    path: ["unit"],
  });

const createShoppingListSchema = z.object({
  name: z.string().trim().min(1).max(80),
});

// PATCH accepts name and/or store. Store-only updates (setting/clearing the
// list's supermarket) intentionally don't require a name.
const updateShoppingListSchema = z
  .object({
    name: z.string().trim().min(1).max(80).optional(),
    supermarketId: z.string().min(1).nullish(),
  })
  .refine(
    (body) => body.name !== undefined || body.supermarketId !== undefined,
    {
      message: "name or supermarketId is required",
    },
  );

const currentShoppingListQuerySchema = z.object({
  defaultName: z.string().trim().min(1).max(80).nullish(),
});

const updateShoppingListEntrySchema = z
  .object({
    quantity: quantitySchema,
    unit: unitSchema,
    note: noteSchema,
    checked: z.boolean().optional(),
  })
  .refine(entryQuantityUnitRefine, {
    message: "unit requires quantity",
    path: ["unit"],
  });

// Opt-in so app builds that still merge the pantry client-side after
// completion don't get every bought item added twice.
const completeShoppingListSchema = z.object({
  mergeIntoPantry: z.boolean().optional(),
});

const INGREDIENT_INCLUDE = { categoryRef: true } as const;

type BoughtEntry = {
  ingredientId: string;
  quantity: number | null;
  unit: string | null;
  note: string | null;
};

// Adds what was bought to the pantry inside the completion transaction, so a
// trip can never end up "completed" with the pantry only half updated.
// Same rules as the old client-side merge:
// - untracked entry (no quantity): add a presence row only if the ingredient
//   has no pantry row at all;
// - tracked entry: add to the newest tracked row with the same ingredient and
//   unit group, converted into that row's unit (1 kg + 500 g = 1.5 kg; never
//   across groups, and untracked rows are left alone, see DECISIONS.md);
//   else create a new row.
const mergeBoughtIntoPantry = async (
  tx: Prisma.TransactionClient,
  userId: string,
  entries: BoughtEntry[],
) => {
  const pantry = await tx.pantryEntry.findMany({
    where: {
      userId,
      ingredientId: { in: [...new Set(entries.map((e) => e.ingredientId))] },
    },
    orderBy: { addedAt: "desc" },
  });

  for (const entry of entries) {
    if (entry.quantity == null) {
      if (!pantry.some((row) => row.ingredientId === entry.ingredientId)) {
        pantry.unshift(
          await tx.pantryEntry.create({
            data: {
              userId,
              ingredientId: entry.ingredientId,
              quantity: null,
              unit: null,
              note: entry.note,
            },
          }),
        );
      }
      continue;
    }

    const bought = toBaseQuantity(entry.quantity, entry.unit ?? "");
    const sameGroupIndex = pantry.findIndex(
      (row) =>
        row.ingredientId === entry.ingredientId &&
        row.quantity != null &&
        toBaseQuantity(row.quantity, row.unit ?? "").family === bought.family,
    );

    if (sameGroupIndex >= 0) {
      const existing = pantry[sameGroupIndex];
      // Base amount of one of the row's units (1000 for kg, 1 for g).
      const rowFactor = toBaseQuantity(1, existing.unit ?? "").amount;
      const added = bought.amount / rowFactor;
      pantry[sameGroupIndex] = await tx.pantryEntry.update({
        where: { id: existing.id },
        data: {
          quantity:
            Math.round(((existing.quantity ?? 0) + added) * 1000) / 1000,
        },
      });
    } else {
      pantry.unshift(
        await tx.pantryEntry.create({
          data: {
            userId,
            ingredientId: entry.ingredientId,
            quantity: entry.quantity,
            unit: entry.unit,
            note: entry.note,
          },
        }),
      );
    }
  }
};

// Store is included so the list header can show the planned store without a
// second request (and so the estimate can name the store for each candidate).
const LIST_INCLUDE = {
  entries: { include: { ingredient: { include: INGREDIENT_INCLUDE } } },
  supermarket: true,
} as const;

type ShoppingListEstimateSource = {
  id: string;
  supermarketId: string | null;
  entries: Array<{
    id: string;
    ingredientId: string;
    quantity: number | null;
    unit: string | null;
    ingredient: { name: string };
  }>;
};

const toPriceCandidate = (
  observation: CurrentPriceObservation | null,
  needed?: NeededAmount,
) => {
  if (!observation) return null;
  const packCount = estimatePackCount(needed, observation);
  return {
    priceMinor: observation.priceMinor,
    // Packs of this product needed to cover the entry, and their total.
    packCount,
    // Clamped so an absurd quantity can't overflow the INTEGER money columns
    // the completion snapshot writes to.
    lineTotalMinor: Math.min(observation.priceMinor * packCount, MAX_MINOR),
    currency: observation.currency,
    supermarketId: observation.supermarketId,
    supermarketName: observation.supermarket?.name ?? null,
    packQty: observation.packQty,
    packUnit: observation.packUnit,
    brand: observation.brand,
    observedAt: observation.observedAt,
  };
};

// One shared estimate definition: the list total uses, per entry, the
// cheapest current price for the entry's quantity (packs needed × price;
// store first, cheapest elsewhere as fallback), while `prefill` is the latest
// observation used to pre-fill the capture form.
// Completion reuses this so the stored snapshot can't drift from the UI.
const buildEstimate = async (shoppingList: ShoppingListEstimateSource) => {
  const ingredientIds = [
    ...new Set(shoppingList.entries.map((entry) => entry.ingredientId)),
  ];
  const observations = await getCurrentPricesForIngredients(
    prisma,
    ingredientIds,
  );

  const observationsByIngredient = new Map<string, CurrentPriceObservation[]>();
  for (const observation of observations) {
    const current =
      observationsByIngredient.get(observation.ingredientId) ?? [];
    current.push(observation);
    observationsByIngredient.set(observation.ingredientId, current);
  }

  // The list's currency comes first: the one that can price the most entries
  // (ties alphabetical). Prices in different currencies are never compared,
  // so a cheaper-looking USD row can't knock an entry out of an EUR total.
  const coverage = new Map<string, number>();
  for (const entry of shoppingList.entries) {
    const currencies = new Set(
      (observationsByIngredient.get(entry.ingredientId) ?? []).map(
        (observation) => observation.currency,
      ),
    );
    for (const code of currencies) {
      coverage.set(code, (coverage.get(code) ?? 0) + 1);
    }
  }
  const listCurrency =
    [...coverage.entries()].sort(
      (a, b) => b[1] - a[1] || a[0].localeCompare(b[0]),
    )[0]?.[0] ?? null;

  const rows = shoppingList.entries.map((entry) => {
    const ingredientObservations =
      observationsByIngredient.get(entry.ingredientId) ?? [];
    const inListCurrency = ingredientObservations.filter(
      (observation) => observation.currency === listCurrency,
    );
    const needed = { quantity: entry.quantity, unit: entry.unit };

    return {
      entryId: entry.id,
      ingredientId: entry.ingredientId,
      ingredientName: entry.ingredient.name,
      // Outside the list currency only when the entry has no price in it.
      candidate: toPriceCandidate(
        pickCheapestPriceObservation(
          inListCurrency.length > 0 ? inListCurrency : ingredientObservations,
          shoppingList.supermarketId,
          needed,
        ),
        needed,
      ),
      prefill: toPriceCandidate(
        pickLatestPriceObservation(
          ingredientObservations,
          shoppingList.supermarketId,
        ),
      ),
    };
  });

  // Honest total: sum the dominant currency only; other currencies are
  // reported as counts, never FX-converted.
  const currencyCounts = new Map<string, number>();
  for (const row of rows) {
    if (!row.candidate) continue;
    currencyCounts.set(
      row.candidate.currency,
      (currencyCounts.get(row.candidate.currency) ?? 0) + 1,
    );
  }

  const [dominantCurrency] = [...currencyCounts.entries()].sort(
    (a, b) => b[1] - a[1] || a[0].localeCompare(b[0]),
  );
  const currency = dominantCurrency?.[0] ?? null;
  const totalMinor = currency
    ? Math.min(
        rows.reduce(
          (sum, row) =>
            row.candidate?.currency === currency
              ? sum + row.candidate.lineTotalMinor
              : sum,
          0,
        ),
        MAX_MINOR,
      )
    : null;
  const pricedCount = rows.filter((row) => row.candidate).length;

  return {
    shoppingListId: shoppingList.id,
    supermarketId: shoppingList.supermarketId,
    currency,
    totalMinor,
    pricedCount,
    unpricedCount: rows.length - pricedCount,
    otherCurrencies: [...currencyCounts.entries()]
      .filter(([code]) => code !== currency)
      .map(([code, count]) => ({ currency: code, count })),
    rows,
  };
};

export async function shoppingListRoutes(server: FastifyInstance) {
  server.get("/shopping-lists", async (request) =>
    prisma.shoppingList.findMany({
      where: { userId: request.userId },
      include: LIST_INCLUDE,
      orderBy: { createdAt: "desc" },
      take: 50,
    }),
  );

  server.get("/shopping-lists/current", async (request) => {
    const { defaultName } = currentShoppingListQuerySchema.parse(
      request.query ?? {},
    );
    const name =
      defaultName?.trim() && defaultName.trim().length > 0
        ? defaultName.trim()
        : "Shopping List";

    const current = await prisma.shoppingList.findFirst({
      where: { userId: request.userId, currentMarker: true },
      include: LIST_INCLUDE,
    });
    if (current && !current.completedAt) return current;
    if (current) {
      // Lists completed before completion cleared the marker still hold the
      // slot; release it so they don't stay "current" (and 409 on every
      // finish) forever.
      await prisma.shoppingList.updateMany({
        where: {
          id: current.id,
          userId: request.userId,
          completedAt: { not: null },
        },
        data: { currentMarker: null },
      });
    }

    // Preserve the prior oldest-list behavior if the canonical list was
    // deleted, and claim it atomically so concurrent requests converge.
    // Completed lists are trip records, never candidates for "current".
    const oldest = await prisma.shoppingList.findFirst({
      where: { userId: request.userId, completedAt: null },
      orderBy: [{ createdAt: "asc" }, { id: "asc" }],
    });
    if (oldest) {
      await prisma.shoppingList.updateMany({
        where: {
          id: oldest.id,
          userId: request.userId,
          currentMarker: null,
        },
        data: { currentMarker: true },
      });

      const claimed = await prisma.shoppingList.findFirst({
        where: { userId: request.userId, currentMarker: true },
        include: LIST_INCLUDE,
      });
      if (claimed) return claimed;
    }

    try {
      return await prisma.shoppingList.create({
        data: {
          userId: request.userId,
          name,
          currentMarker: true,
        },
        include: LIST_INCLUDE,
      });
    } catch (error) {
      // The unique marker arbitrates simultaneous first requests. Return the
      // winner instead of turning the losing request into a 409.
      if (error instanceof Error && "code" in error && error.code === "P2002") {
        const winner = await prisma.shoppingList.findFirst({
          where: { userId: request.userId, currentMarker: true },
          include: LIST_INCLUDE,
        });
        if (winner) return winner;
      }
      throw error;
    }
  });

  server.get("/shopping-lists/:id", async (request, reply) => {
    const { id } = request.params as { id: string };

    const shoppingList = await prisma.shoppingList.findFirst({
      where: { id, userId: request.userId },
      include: LIST_INCLUDE,
    });

    if (!shoppingList) {
      return reply.code(404).send({ error: "Shopping list not found" });
    }

    return shoppingList;
  });

  // Estimator: one request returns the cheapest candidate per ingredient
  // (store first, cheapest elsewhere as fallback) plus the capture prefill.
  server.get("/shopping-lists/:id/estimate", async (request, reply) => {
    const { id } = request.params as { id: string };

    const shoppingList = await prisma.shoppingList.findFirst({
      where: { id, userId: request.userId },
      include: {
        entries: {
          include: { ingredient: { select: { name: true } } },
          orderBy: { createdAt: "asc" },
        },
      },
    });

    if (!shoppingList) {
      return reply.code(404).send({ error: "Shopping list not found" });
    }

    return buildEstimate(shoppingList);
  });

  // Completion = one shopping trip. The checked entries are what was bought:
  // they stay on this list as its record, and the snapshot + ledger estimate
  // price only them. If this is the canonical current list, a fresh current
  // list (same name and store) takes over and the unchecked entries move to
  // it, so the next trip completes (and is recorded) again.
  server.post("/shopping-lists/:id/complete", async (request, reply) => {
    const { id } = request.params as { id: string };
    const { mergeIntoPantry } = completeShoppingListSchema.parse(
      request.body ?? {},
    );

    const shoppingList = await prisma.shoppingList.findFirst({
      where: { id, userId: request.userId },
      include: {
        entries: {
          include: { ingredient: { select: { name: true } } },
        },
      },
    });

    if (!shoppingList) {
      return reply.code(404).send({ error: "Shopping list not found" });
    }
    if (shoppingList.completedAt) {
      return reply.code(409).send({ error: "Shopping list already completed" });
    }

    const boughtEntries = shoppingList.entries.filter((entry) => entry.checked);
    if (boughtEntries.length === 0) {
      return reply.code(400).send({ error: "No checked entries to complete" });
    }

    const estimate = await buildEstimate({
      ...shoppingList,
      entries: boughtEntries,
    });
    const completedAt = new Date();

    const completed = await prisma.$transaction(async (tx) => {
      // Claim completion only while the row is still incomplete. PostgreSQL
      // rechecks this predicate after waiting on another concurrent updater.
      // Clearing the marker frees the per-user current slot for the new list.
      const claim = await tx.shoppingList.updateMany({
        where: { id, userId: request.userId, completedAt: null },
        data: {
          completedAt,
          estimatedTotalMinor: estimate.totalMinor,
          estimatedCurrency: estimate.currency,
          currentMarker: null,
        },
      });
      if (claim.count === 0) return null;

      if (mergeIntoPantry) {
        await mergeBoughtIntoPantry(tx, request.userId, boughtEntries);
      }

      if (shoppingList.currentMarker) {
        const nextList = await tx.shoppingList.create({
          data: {
            userId: request.userId,
            name: shoppingList.name,
            supermarketId: shoppingList.supermarketId,
            currentMarker: true,
          },
        });
        // Move everything that wasn't priced/merged above (not the live
        // `checked: false`): a toggle that lands between the read and this
        // transaction would otherwise leave an entry in neither place.
        await tx.shoppingListEntry.updateMany({
          where: {
            shoppingListId: id,
            id: { notIn: boughtEntries.map((entry) => entry.id) },
          },
          data: { shoppingListId: nextList.id },
        });
      }

      const completed = await tx.shoppingList.findFirst({
        where: { id, userId: request.userId },
        include: LIST_INCLUDE,
      });
      if (!completed) return null;

      // Nothing priced means nothing to record in the ledger; the snapshot
      // stays null rather than pretending the trip cost zero.
      if (estimate.currency && estimate.totalMinor != null) {
        await tx.expense.create({
          data: {
            userId: request.userId,
            amountMinor: estimate.totalMinor,
            currency: estimate.currency,
            spentAt: completedAt,
            source: "ESTIMATE",
            supermarketId: shoppingList.supermarketId,
            shoppingListId: id,
            note: shoppingList.name,
          },
        });
      }

      return completed;
    });
    if (!completed) {
      return reply.code(409).send({ error: "Shopping list already completed" });
    }
    return completed;
  });

  server.post("/shopping-lists", async (request) => {
    const { name } = createShoppingListSchema.parse(request.body ?? {});

    return prisma.shoppingList.create({
      data: { userId: request.userId, name: name.trim() },
      include: LIST_INCLUDE,
    });
  });

  server.patch("/shopping-lists/:id", async (request, reply) => {
    const { id } = request.params as { id: string };
    const { name, supermarketId } = updateShoppingListSchema.parse(
      request.body ?? {},
    );

    const shoppingList = await prisma.shoppingList.findFirst({
      where: { id, userId: request.userId },
    });
    if (!shoppingList) {
      return reply.code(404).send({ error: "Shopping list not found" });
    }
    // The store of a finished trip is part of its record.
    if (shoppingList.completedAt) {
      return reply.code(409).send({ error: "Shopping list already completed" });
    }

    // Turning empty string / null into null clears the store; a missing field
    // leaves the existing store untouched.
    const nextSupermarketId =
      supermarketId === undefined
        ? shoppingList.supermarketId
        : supermarketId == null || supermarketId.trim() === ""
          ? null
          : supermarketId.trim();
    if (nextSupermarketId) {
      const supermarket = await prisma.supermarket.findFirst({
        where: { id: nextSupermarketId, userId: request.userId },
      });
      if (!supermarket) {
        return reply.code(400).send({ error: "Invalid supermarket" });
      }
    }

    return prisma.shoppingList.update({
      where: { id, userId: request.userId },
      data: {
        ...(name !== undefined ? { name: name.trim() } : {}),
        ...(supermarketId !== undefined
          ? { supermarketId: nextSupermarketId }
          : {}),
      },
      include: LIST_INCLUDE,
    });
  });

  server.delete("/shopping-lists/:id", async (request, reply) => {
    const { id } = request.params as { id: string };

    await prisma.shoppingList.delete({ where: { id, userId: request.userId } });
    return reply.code(204).send();
  });

  server.post("/shopping-list-entries", async (request, reply) => {
    const { shoppingListId, ingredientId, quantity, unit, note } =
      createShoppingListEntrySchema.parse(request.body ?? {});

    const shoppingList = await prisma.shoppingList.findFirst({
      where: { id: shoppingListId, userId: request.userId },
    });
    if (!shoppingList) {
      return reply.code(404).send({ error: "Shopping list not found" });
    }
    // A completed list is a trip record; an add from a screen still holding
    // its id (e.g. after a timed-out finish) would vanish from view.
    if (shoppingList.completedAt) {
      return reply.code(409).send({ error: "Shopping list already completed" });
    }

    const ingredient = await prisma.ingredient.findFirst({
      where: { id: ingredientId, userId: request.userId },
    });
    if (!ingredient) {
      return reply.code(400).send({ error: "invalid ingredient" });
    }

    return prisma.shoppingListEntry.create({
      data: {
        shoppingListId,
        ingredientId,
        quantity: quantity ?? null,
        unit: unit ?? null,
        note: normalizeNote(note) ?? null,
        checked: false,
      },
      include: { ingredient: { include: INGREDIENT_INCLUDE } },
    });
  });

  server.patch("/shopping-list-entries/:id", async (request, reply) => {
    const { id } = request.params as { id: string };
    const { quantity, unit, note, checked } =
      updateShoppingListEntrySchema.parse(request.body ?? {});

    const existingEntry = await prisma.shoppingListEntry.findFirst({
      where: { id, shoppingList: { userId: request.userId } },
      include: { shoppingList: { select: { completedAt: true } } },
    });

    if (!existingEntry) {
      return reply.code(404).send({ error: "Shopping list entry not found" });
    }
    // A finished trip is a record (ledger estimate, "bought" stats): a stale
    // screen on another device must not rewrite it.
    if (existingEntry.shoppingList.completedAt) {
      return reply.code(409).send({ error: "Shopping list already completed" });
    }

    const nextQuantity =
      quantity === undefined ? existingEntry.quantity : quantity;
    const nextUnit = unit === undefined ? existingEntry.unit : unit;
    if (nextUnit != null && nextQuantity == null) {
      return reply.code(400).send({ error: "unit requires quantity" });
    }

    return prisma.shoppingListEntry.update({
      where: { id, shoppingList: { userId: request.userId } },
      data: {
        ...(quantity !== undefined ? { quantity } : {}),
        ...(unit !== undefined ? { unit } : {}),
        ...(note !== undefined ? { note: normalizeNote(note) } : {}),
        ...(checked !== undefined ? { checked } : {}),
      },
      include: { ingredient: { include: INGREDIENT_INCLUDE } },
    });
  });

  server.delete("/shopping-list-entries/:id", async (request, reply) => {
    const { id } = request.params as { id: string };

    const existingEntry = await prisma.shoppingListEntry.findFirst({
      where: { id, shoppingList: { userId: request.userId } },
      include: { shoppingList: { select: { completedAt: true } } },
    });
    if (!existingEntry) {
      return reply.code(404).send({ error: "Shopping list entry not found" });
    }
    // A finished trip is a record (ledger estimate, "bought" stats): a stale
    // screen on another device must not rewrite it.
    if (existingEntry.shoppingList.completedAt) {
      return reply.code(409).send({ error: "Shopping list already completed" });
    }

    await prisma.shoppingListEntry.delete({ where: { id } });
    return reply.code(204).send();
  });
}
