import type { IngredientPrice } from "../apis/ingredients";

// Everything price history derives from observations lives here: range
// windows, dominant currency, per-unit families, series assembly, and the
// chart/slot plan. No component or screen re-derives any of it — mirroring
// how backend/lib/prices is the single source of truth for write-side rules.

// Money is integer minor units everywhere; per-unit values stay in minor
// units too (e.g. cents per kg) and only format at the UI edge.
export type PriceRange = "1M" | "3M" | "1Y" | "ALL";

export const PRICE_RANGES = ["1M", "3M", "1Y", "ALL"] as const;

export const DEFAULT_PRICE_RANGE: PriceRange = "3M";

// A price series family: mass (€/kg) and volume (€/L). Pack sizes in these
// units produce per-unit points; every other pack unit (pc, slice, pack, box,
// bottle, can, tsp, tbsp) stays absolute-price-only — no density guesses.
export type UnitFamily = "mass" | "volume";

export const FAMILY_BASE_UNIT: Record<UnitFamily, string> = {
  mass: "kg",
  volume: "L",
};

const FAMILY_BY_UNIT: Partial<Record<string, UnitFamily>> = {
  g: "mass",
  kg: "mass",
  ml: "volume",
  L: "volume",
};

export const unitFamily = (
  packUnit: string | null | undefined,
): UnitFamily | null => (packUnit ? (FAMILY_BY_UNIT[packUnit] ?? null) : null);

// Price per kg / per L for one observation: null when the pack doesn't
// convert (no pack, or a unit outside the two families above).
export const unitPriceMinor = (
  priceMinor: number,
  packQty: number | null,
  packUnit: string | null,
): { value: number; family: UnitFamily } | null => {
  const family = unitFamily(packUnit);
  if (!family || packQty == null || packQty <= 0) return null;

  // g→×1000 for per-kg; kg→×1. Same mapping for ml→per-L and L→×1.
  const multiplier = packUnit === "g" || packUnit === "ml" ? 1000 : 1;
  return { value: Math.round((priceMinor * multiplier) / packQty), family };
};

// Goes back `months` calendar months, clamping the day to the target month's
// length: Mar 31 − 1 month = Feb 28/29, not Mar 3 (what setMonth overflows to).
const monthsBefore = (now: Date, months: number): Date => {
  const start = new Date(now);
  const day = start.getDate();
  start.setDate(1);
  start.setMonth(start.getMonth() - months);
  const lastDay = new Date(
    start.getFullYear(),
    start.getMonth() + 1,
    0,
  ).getDate();
  start.setDate(Math.min(day, lastDay));
  return start;
};

// Start of the window shown for a range selection (null = everything).
// Calendar-accurate: 1M/3M/1Y go back by months/years, not fixed day counts.
export const rangeStart = (
  range: PriceRange,
  now = new Date(),
): Date | null => {
  switch (range) {
    case "1M":
      return monthsBefore(now, 1);
    case "3M":
      return monthsBefore(now, 3);
    case "1Y":
      return monthsBefore(now, 12);
    case "ALL":
      return null;
  }
};

export const observationsInRange = (
  observations: IngredientPrice[],
  range: PriceRange,
  now = new Date(),
): IngredientPrice[] => {
  const start = rangeStart(range, now);
  if (!start) return observations;
  return observations.filter(
    (observation) => new Date(observation.observedAt) >= start,
  );
};

// Dominant currency = currency with the most observations; ties resolve
// alphabetically. Same rule as the shopping-list estimate — money is never
// FX-converted, so a series only ever holds one currency.
export const dominantCurrency = (
  observations: IngredientPrice[],
): string | null => {
  const counts = new Map<string, number>();
  for (const observation of observations) {
    counts.set(
      observation.currency,
      (counts.get(observation.currency) ?? 0) + 1,
    );
  }

  let currency: string | null = null;
  let count = 0;
  for (const [candidate, candidateCount] of [...counts.entries()].sort()) {
    if (candidateCount > count) {
      currency = candidate;
      count = candidateCount;
    }
  }
  return currency;
};

export type SeriesPoint = {
  observation: IngredientPrice;
  priceMinor: number;
  /** Per-unit price when the pack converts; null otherwise. */
  unitPrice: { value: number; family: UnitFamily } | null;
};

export type PriceSeries = {
  currency: string;
  /** Observations in range + currency, ascending by observedAt. */
  points: SeriesPoint[];
  /** Observations in range logged in another currency (never plotted). */
  otherCurrencies: Array<{ currency: string; count: number }>;
};

// One series, ascending by time: the observations in range whose currency is
// dominant in that range (so switching currency never leaves an empty range
// while it has prices). Promo observations stay in the series (they are real
// money) — the chart plan decides where they appear.
export const buildPriceSeries = (
  observations: IngredientPrice[],
  range: PriceRange,
  now = new Date(),
): PriceSeries => {
  const inRange = observationsInRange(observations, range, now);
  const currency =
    dominantCurrency(inRange) ?? dominantCurrency(observations) ?? "EUR";
  const otherCurrencies = new Map<string, number>();
  const points: SeriesPoint[] = [];

  for (const observation of [...inRange].sort(
    (a, b) =>
      new Date(a.observedAt).getTime() - new Date(b.observedAt).getTime(),
  )) {
    if (observation.currency !== currency) {
      otherCurrencies.set(
        observation.currency,
        (otherCurrencies.get(observation.currency) ?? 0) + 1,
      );
      continue;
    }
    points.push({
      observation,
      priceMinor: observation.priceMinor,
      unitPrice: unitPriceMinor(
        observation.priceMinor,
        observation.packQty,
        observation.packUnit,
      ),
    });
  }

  return {
    currency,
    points,
    otherCurrencies: [...otherCurrencies.entries()].map(
      ([pointCurrency, count]) => ({ currency: pointCurrency, count }),
    ),
  };
};

const isPromoObservation = (observation: IngredientPrice): boolean =>
  observation.isPromo === true;

// Which family the unit-price series shows: the one with the most pack-
// bearing points in the series; ties go to mass (the more conventional
// €/kg reading).
export const dominantUnitFamily = (
  points: SeriesPoint[],
): UnitFamily | null => {
  const counts: Record<UnitFamily, number> = { mass: 0, volume: 0 };

  for (const point of points) {
    const family = point.unitPrice?.family;
    if (!family) continue;
    counts[family] += 1;
  }

  if (counts.mass === 0 && counts.volume === 0) return null;
  if (counts.mass >= counts.volume) return "mass";
  return "volume";
};

// The honest-total rule: a per-unit series only shows when at least two
// points in range carry that family's unit-price.
export const unitSeriesVisible = (
  points: SeriesPoint[],
  family: UnitFamily,
): boolean =>
  points.filter((point) => point.unitPrice?.family === family).length >= 2;

export type ChartSlot = {
  /** Observation timestamp for the plotted point at this slot. */
  observedAt: string;
  /**
   * Trend-plane value (minor units): the observation's own price when it is a
   * trend point, or the flat continuation of the nearest trend price when the
   * slot belongs to an excluded point (promo or, in unit mode, another
   * family) — so excluded points never become trend vertices.
   */
  value: number;
  /**
   * Marker-plane value (minor units): the point's own price when it's a
   * promo marker, null otherwise. Markers render as hollow dots and stay
   * out of the headline trend.
   */
  promoValue: number | null;
};

export type ChartSeriesPlan = {
  currency: string;
  /** One slot per plotted point, ascending by observedAt. */
  slots: ChartSlot[];
  /** False when every plotted point is a promo (trend set left empty). */
  hasTrend: boolean;
};

// The plan the chart renders: even slots (one per plotted point), a trend
// line that never uses excluded points as vertices, and promo prices as
// standalone hollow markers. Plotting plane:
//  - absolute mode: every observation is plotted.
//  - unit mode: only pack observations whose unit price belongs to the
//    chosen family are plotted.
export const buildChartSlots = (
  series: PriceSeries,
  unitMode: boolean,
  family: UnitFamily,
): ChartSeriesPlan => {
  const plotted = series.points.filter((point) =>
    unitMode ? point.unitPrice?.family === family : true,
  );

  const meta = plotted.map((point) => {
    const promo = isPromoObservation(point.observation);
    const ownValue = unitMode
      ? (point.unitPrice?.value ?? null)
      : point.priceMinor;
    return {
      observedAt: point.observation.observedAt,
      isTrend: !promo && ownValue != null,
      ownValue,
      promo,
    };
  });

  // Padding values: the nearest plotted trend price, preferring the price
  // before the slot and falling back to the one after it (a promo logged
  // before any regular price still shows where the trend will be).
  const previous = new Array<number | null>(meta.length).fill(null);
  let lastTrend: number | null = null;
  for (let i = 0; i < meta.length; i++) {
    if (meta[i].isTrend) {
      lastTrend = meta[i].ownValue as number;
    }
    previous[i] = lastTrend;
  }

  const next = new Array<number | null>(meta.length).fill(null);
  let nextTrend: number | null = null;
  for (let i = meta.length - 1; i >= 0; i--) {
    if (meta[i].isTrend) {
      nextTrend = meta[i].ownValue as number;
    }
    next[i] = nextTrend;
  }

  const slots: ChartSlot[] = meta.map((entry, i) => ({
    observedAt: entry.observedAt,
    value: entry.isTrend
      ? (entry.ownValue as number)
      : (previous[i] ?? next[i] ?? 0),
    promoValue: entry.promo ? (entry.ownValue ?? null) : null,
  }));

  return {
    currency: series.currency,
    slots,
    hasTrend: slots.length > 0 && meta.some((entry) => entry.isTrend),
  };
};

// Store comparison rows: one row per current observation (the /current
// endpoint already keeps it to the latest per (store, pack, brand)). Rows
// with a comparable unit price come first — mass then volume, ascending —
// and the rest follow, ascending by absolute price. €/kg and €/L never
// compete in one sorted run.
export type StorePriceRow = {
  price: IngredientPrice;
  unitPrice: { value: number; family: UnitFamily } | null;
};

const familyRank = (row: StorePriceRow): number =>
  row.unitPrice?.family === "mass"
    ? 0
    : row.unitPrice?.family === "volume"
      ? 1
      : 2;

export const buildStoreComparisonRows = (
  current: IngredientPrice[],
): StorePriceRow[] =>
  current
    .map((price) => ({
      price,
      unitPrice: unitPriceMinor(
        price.priceMinor,
        price.packQty,
        price.packUnit,
      ),
    }))
    .sort((a, b) => {
      if (familyRank(a) !== familyRank(b)) return familyRank(a) - familyRank(b);
      if (a.unitPrice && b.unitPrice) {
        return a.unitPrice.value - b.unitPrice.value;
      }
      return a.price.priceMinor - b.price.priceMinor;
    });

// Most recent observations, newest first, capped — the sparkline and the
// observation list never need the full history at once.
export const latestObservations = (
  observations: IngredientPrice[],
  count: number,
): IngredientPrice[] =>
  [...observations]
    .sort(
      (a, b) =>
        new Date(b.observedAt).getTime() - new Date(a.observedAt).getTime(),
    )
    .slice(0, count);
