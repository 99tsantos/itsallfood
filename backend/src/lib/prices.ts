import type { Prisma, PrismaClient } from "@prisma/client";

// Shared price-observation helpers. This file is the single source of truth
// for "current price" (latest observation per tuple) and for insert-only
// writes with same-day dedupe — no consumer re-derives either.

type PriceObservationInput = {
  ingredientId: string;
  supermarketId: string;
  priceMinor: number;
  currency: string;
  packQty: number | null;
  packUnit: string | null;
  brand: string | null;
  isPromo: boolean | null;
};

type Db = PrismaClient | Prisma.TransactionClient;

// A price observation key: latest observation per (ingredient, supermarket,
// pack, brand). Pack units are enum-validated at the route, so no further
// normalization is needed here; null always matches only null.
export const currentPriceGroupKey = (entry: {
  supermarketId: string;
  packQty: number | null;
  packUnit: string | null;
  brand: string | null;
}): string =>
  [
    entry.supermarketId,
    entry.packQty ?? "",
    entry.packUnit ?? "",
    entry.brand ?? "",
  ].join("|");

// Brand is an observable, not identity: empty string becomes null at the
// route boundary. When filtering in Prisma, always pass an explicit null
// (never `undefined`, which Prisma treats as "any brand").
export const normalizeBrand = (
  brand: string | null | undefined,
): string | null => {
  if (brand === undefined || brand === null) return null;
  const trimmed = brand.trim();
  return trimmed ? trimmed : null;
};

// Pack size both-or-neither: packUnit requires packQty (same rule as entry
// quantity/unit).
export const packQuantityUnitRefine = (value: {
  packQty?: number | null;
  packUnit?: string | null;
}) => !(value.packUnit != null && value.packQty == null);

// Start of the UTC day. The server cannot see the client's local day; the
// dedupe is a same-trip safety net, so a UTC-day boundary is a good enough
// approximation (Portugal sits within UTC±1).
export const startOfUtcDay = (date: Date): Date => {
  const start = new Date(date);
  start.setUTCHours(0, 0, 0, 0);
  return start;
};

const observationWhere = (
  input: Omit<PriceObservationInput, "isPromo">,
  observedAfter: Date,
): Prisma.IngredientPriceWhereInput => ({
  ingredientId: input.ingredientId,
  supermarketId: input.supermarketId,
  priceMinor: input.priceMinor,
  currency: input.currency,
  packQty: input.packQty ?? null,
  packUnit: input.packUnit ?? null,
  brand: normalizeBrand(input.brand),
  observedAt: { gte: observedAfter },
});

// Insert-only write. If the exact same observation (ingredient + supermarket
// + pack + brand + price + currency) was already logged today, return the
// existing row instead of creating a duplicate.
export const logPriceObservation = (
  db: Db,
  input: PriceObservationInput,
  now: Date,
) =>
  db.ingredientPrice
    .findFirst({
      where: observationWhere(input, startOfUtcDay(now)),
      orderBy: { observedAt: "desc" },
    })
    .then((existing) => {
      if (existing) return existing;

      return db.ingredientPrice.create({
        data: {
          ingredientId: input.ingredientId,
          supermarketId: input.supermarketId,
          priceMinor: input.priceMinor,
          currency: input.currency,
          observedAt: now,
          packQty: input.packQty ?? null,
          packUnit: input.packUnit ?? null,
          brand: normalizeBrand(input.brand),
          isPromo: input.isPromo ?? null,
        },
      });
    });

// "Current price" for a set of ingredients: the latest observation per
// (ingredient, supermarket, pack, brand). Read-side only; one query for the
// whole set (shopping-list estimator), ordered by the DB index and deduped in
// memory. Callers group the result by `ingredientId`.
export const getCurrentPricesForIngredients = (
  db: Db,
  ingredientIds: string[],
) => {
  if (ingredientIds.length === 0) {
    return Promise.resolve<CurrentPriceObservation[]>([]);
  }

  return db.ingredientPrice
    .findMany({
      where: { ingredientId: { in: ingredientIds } },
      orderBy: { observedAt: "desc" },
      include: { supermarket: true },
    })
    .then((observations) => {
      const seen = new Set<string>();
      return observations.filter((entry) => {
        const key = `${entry.ingredientId}|${currentPriceGroupKey(entry)}`;
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      });
    });
};

// "Current price" for one ingredient: same rule as above, single-id wrapper.
export const getCurrentPricesForIngredient = (db: Db, ingredientId: string) =>
  getCurrentPricesForIngredients(db, [ingredientId]);

export type CurrentPriceObservation = Prisma.IngredientPriceGetPayload<{
  include: { supermarket: true };
}>;

// Cheapest current observation: prefer the given store, fall back to any store
// when the preferred one has no current price for that ingredient. Ties go to
// the most recently observed row.
export const pickCheapestPriceObservation = (
  observations: CurrentPriceObservation[],
  preferredSupermarketId?: string | null,
): CurrentPriceObservation | null => {
  const preferred = preferredSupermarketId
    ? observations.filter(
        (entry) => entry.supermarketId === preferredSupermarketId,
      )
    : [];
  const candidates = preferred.length > 0 ? preferred : observations;

  return candidates.reduce<CurrentPriceObservation | null>(
    (cheapest, entry) => {
      if (!cheapest) return entry;
      if (entry.priceMinor < cheapest.priceMinor) return entry;
      if (
        entry.priceMinor === cheapest.priceMinor &&
        entry.observedAt > cheapest.observedAt
      ) {
        return entry;
      }
      return cheapest;
    },
    null,
  );
};

// Latest current observation: same store preference, then newest observedAt.
// The DB query already orders by observedAt desc, so the first match is the
// newest.
export const pickLatestPriceObservation = (
  observations: CurrentPriceObservation[],
  preferredSupermarketId?: string | null,
): CurrentPriceObservation | null => {
  const preferred = preferredSupermarketId
    ? observations.filter(
        (entry) => entry.supermarketId === preferredSupermarketId,
      )
    : [];
  return (preferred.length > 0 ? preferred : observations)[0] ?? null;
};
