import { QueryClient } from "@tanstack/react-query";

import { ApiError } from "../apis/client";

export const queryClient = new QueryClient({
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
