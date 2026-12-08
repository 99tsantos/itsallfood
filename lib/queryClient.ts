import {
  focusManager,
  MutationCache,
  QueryClient,
} from "@tanstack/react-query";
import { AppState, Platform } from "react-native";

import { ApiError } from "../apis/client";
import { getActiveTranslations } from "../i18n";
import { showApiError } from "./toast";

declare module "@tanstack/react-query" {
  interface Register {
    mutationMeta: {
      // Set on hooks whose callers show their own message (a specific 409,
      // a duplicate fallback, an inline error), so the toast isn't doubled.
      handlesOwnError?: boolean;
    };
  }
}

export const queryClient = new QueryClient({
  // Every failed mutation reaches the user once, without each screen having
  // to remember: callers only catch to stop their own flow.
  mutationCache: new MutationCache({
    onError: (error, _variables, _context, mutation) => {
      if (mutation.meta?.handlesOwnError) return;
      // A 401 signs the user out (apis/client.ts); no toast on top of that.
      if (error instanceof ApiError && error.status === 401) return;
      showApiError(error, getActiveTranslations().common.errors.requestFailed);
    },
  }),
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      // An expired token will fail the same way on every attempt, and each 401
      // triggers a sign-out, so retrying only fires duplicate auth work. A 404
      // (deleted or foreign id) won't appear on a retry either.
      retry: (failureCount, error) =>
        failureCount < 2 &&
        !(
          error instanceof ApiError &&
          (error.status === 401 || error.status === 403 || error.status === 404)
        ),
    },
  },
});

// Web refetches stale queries when the tab regains focus out of the box; on
// a phone that signal is the app returning to the foreground. Without it a
// list finished on another device stays stale until a full reload.
if (Platform.OS !== "web") {
  focusManager.setEventListener((handleFocus) => {
    const subscription = AppState.addEventListener("change", (state) => {
      handleFocus(state === "active");
    });
    return () => subscription.remove();
  });
}
