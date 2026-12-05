// Per-user rate limits for recipe import. Sit on the import routes as a
// preHandler, so they run AFTER the global auth hook and are keyed by
// request.userId — never by IP. That ordering is the point: the global
// per-IP limiter stays a coarse guard (see TODO Health Check about trustProxy
// behind Render), while the routes decide per user, not per network.
//
// Two budgets: URL import fetches a remote page (≈1/30s, 20/day); paste
// import is pure CPU over ≤20KB of text, so it only needs a loose guard.
//
// In-memory for v1: single-instance servers, resets on redeploy. Plugging
// Redis in later is a matter of swapping the usage map.

const DAY_MS = 24 * 60 * 60 * 1000;

type Usage = {
  lastCall: number;
  dayTimestamps: number[];
};

export type ImportLimitCheck = {
  allowed: boolean;
  /** Seconds until the next import is allowed; 0 when allowed. */
  retryAfterSeconds: number;
};

export type ImportLimiter = (userId: string, now?: number) => ImportLimitCheck;

export const createImportLimiter = ({
  minIntervalMs,
  dailyMax,
}: {
  minIntervalMs: number;
  dailyMax: number;
}): ImportLimiter => {
  const usageByUser = new Map<string, Usage>();

  return (userId, now = Date.now()) => {
    const usage = usageByUser.get(userId);
    if (!usage) {
      usageByUser.set(userId, { lastCall: now, dayTimestamps: [now] });
      return { allowed: true, retryAfterSeconds: 0 };
    }

    // The call only consumes budget when it is allowed — a rejected retry
    // storm cannot starve the user's daily allowance further.
    if (now - usage.lastCall < minIntervalMs) {
      const seconds = Math.max(
        1,
        Math.ceil((minIntervalMs - (now - usage.lastCall)) / 1000),
      );
      return { allowed: false, retryAfterSeconds: seconds };
    }

    usage.dayTimestamps = usage.dayTimestamps.filter(
      (timestamp) => now - timestamp < DAY_MS,
    );
    if (usage.dayTimestamps.length >= dailyMax) {
      const oldest = usage.dayTimestamps[0];
      return {
        allowed: false,
        retryAfterSeconds: Math.max(
          1,
          Math.ceil((oldest + DAY_MS - now) / 1000),
        ),
      };
    }

    usage.lastCall = now;
    usage.dayTimestamps.push(now);
    return { allowed: true, retryAfterSeconds: 0 };
  };
};

export const urlImportLimit = createImportLimiter({
  minIntervalMs: 30_000,
  dailyMax: 20,
});

export const pasteImportLimit = createImportLimiter({
  minIntervalMs: 3_000,
  dailyMax: 200,
});
