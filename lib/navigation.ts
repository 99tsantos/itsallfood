import type { Href, useRouter } from "expo-router";

type Router = ReturnType<typeof useRouter>;

/**
 * Leaves the current screen the way the system back button would: back to
 * wherever the user came from, or to `fallback` when there's no history
 * (e.g. a deep link). Use instead of `router.replace` when a screen closes
 * itself after save/delete, so the closed screen isn't left in the back
 * history.
 */
export function goBackOr(router: Router, fallback: Href) {
  if (router.canGoBack()) {
    router.back();
  } else {
    router.replace(fallback);
  }
}
