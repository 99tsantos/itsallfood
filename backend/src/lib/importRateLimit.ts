// Per-user rate limit for recipe import (≈1/30s, 20/day). Sits on the import
// routes as a preHandler, so it runs AFTER the global auth hook and is keyed
// by request.userId — never by IP. That ordering is the point: the global
// per-IP limiter stays a coarse guard (see TODO Health Check about trustProxy
// behind Render), while the route that does server-side fetching decides per
// user, not per network.
//
// In-memory for v1: single-instance servers, resets on redeploy. Plugging
// Redis in later is a matter of swapping these two maps.

const MIN_INTERVAL_MS = 30_000;
const DAILY_MAX = 20;
const DAY_MS = 24 * 60 * 60 * 1000;

type Usage = {
  lastCall: number;
  dayTimestamps: number[];
};

const usageByUser = new Map<string, Usage>();

export type ImportLimitCheck = {
  allowed: boolean;
  /** Seconds until the next import is allowed; 0 when allowed. */
  retryAfterSeconds: number;
};

export const checkImportLimit = (
  userId: string,
  now: number = Date.now(),
): ImportLimitCheck => {
  const usage = usageByUser.get(userId);
  if (!usage) {
    usageByUser.set(userId, { lastCall: now, dayTimestamps: [now] });
    return { allowed: true, retryAfterSeconds: 0 };
  }

  // The call only consumes budget when it is allowed — a rejected retry storm
  // cannot starve the user's daily allowance further.
  if (now - usage.lastCall < MIN_INTERVAL_MS) {
    const seconds = Math.max(
      1,
      Math.ceil((MIN_INTERVAL_MS - (now - usage.lastCall)) / 1000),
    );
    return { allowed: false, retryAfterSeconds: seconds };
  }

  usage.dayTimestamps = usage.dayTimestamps.filter(
    (timestamp) => now - timestamp < DAY_MS,
  );
  if (usage.dayTimestamps.length >= DAILY_MAX) {
    const oldest = usage.dayTimestamps[0];
    return {
      allowed: false,
      retryAfterSeconds: Math.max(1, Math.ceil((oldest + DAY_MS - now) / 1000)),
    };
  }

  usage.lastCall = now;
  usage.dayTimestamps.push(now);
  return { allowed: true, retryAfterSeconds: 0 };
};
