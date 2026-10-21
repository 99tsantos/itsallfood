const DEFAULT_API_BASE_URL = "http://localhost:4000";
const rawApiBaseUrl =
  process.env.EXPO_PUBLIC_API_URL?.trim() || DEFAULT_API_BASE_URL;

export const API_BASE_URL = rawApiBaseUrl.replace(/\/+$/, "");

type AccessTokenGetter = () => Promise<string | null> | string | null;

let accessTokenGetter: AccessTokenGetter | null = null;
let sessionRefresher: (() => Promise<string | null>) | null = null;
let onUnauthorized: (() => void) | null = null;

export function setAccessTokenGetter(
  getter: AccessTokenGetter | null,
): void {
  accessTokenGetter = getter;
}

// Called once when a request comes back 401: returns a fresh access token if
// the session could be refreshed, or null if the caller should sign out.
export function setSessionRefresher(
  refresher: (() => Promise<string | null>) | null,
): void {
  sessionRefresher = refresher;
}

export function setOnUnauthorized(handler: (() => void) | null): void {
  onUnauthorized = handler;
}

export type ApiIssue = {
  path: string;
  message: string;
};

export class ApiError extends Error {
  status: number;
  issues?: ApiIssue[];

  constructor(message: string, status: number, issues?: ApiIssue[]) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.issues = issues;
  }
}

export type RequestOptions = RequestInit & {
  timeoutMs?: number;
};

const DEFAULT_TIMEOUT_MS = 10_000;

export async function request<T>(
  path: string,
  init?: RequestOptions,
): Promise<T> {
  const { timeoutMs = DEFAULT_TIMEOUT_MS, ...fetchInit } = init ?? {};
  const headers = new Headers(fetchInit?.headers ?? {});
  const body = fetchInit?.body;

  if (
    body != null &&
    !(body instanceof FormData) &&
    !headers.has("Content-Type")
  ) {
    headers.set("Content-Type", "application/json");
  }

  let sentToken = false;
  if (accessTokenGetter && !headers.has("Authorization")) {
    try {
      const token = await accessTokenGetter();
      if (token) {
        headers.set("Authorization", `Bearer ${token}`);
        sentToken = true;
      }
    } catch {
      // Send the request unauthenticated; the API will answer with a 401.
    }
  }

  const performFetch = async (): Promise<Response> => {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), timeoutMs);

    const externalSignal = fetchInit.signal;
    if (externalSignal) {
      if (externalSignal.aborted) {
        controller.abort();
      } else {
        externalSignal.addEventListener("abort", () => controller.abort(), {
          once: true,
        });
      }
    }

    try {
      return await fetch(`${API_BASE_URL}${path}`, {
        ...fetchInit,
        headers,
        signal: controller.signal,
      });
    } catch (error) {
      if (error instanceof Error && error.name === "AbortError") {
        throw new ApiError("Request timed out", 0);
      }
      throw new ApiError(
        error instanceof Error ? error.message : "Network request failed",
        0,
      );
    } finally {
      clearTimeout(timeout);
    }
  };

  let response = await performFetch();

  // An expired access token is routine: try a single silent refresh and retry
  // before deciding the session is really dead.
  if (response.status === 401 && sentToken && sessionRefresher) {
    try {
      const refreshedToken = await sessionRefresher();
      if (refreshedToken) {
        headers.set("Authorization", `Bearer ${refreshedToken}`);
        response = await performFetch();
      }
    } catch {
      // Treat a failed refresh like a failed request; sign out below.
    }
  }

  if (!response.ok) {
    const errorText = await response.text();
    let message = errorText || "Request failed";
    let issues: ApiIssue[] | undefined;
    try {
      const parsed = JSON.parse(errorText) as {
        error?: string;
        issues?: ApiIssue[];
      };
      if (parsed.error) {
        message = parsed.error;
      }
      issues = parsed.issues;
    } catch {
      // Keep raw text as the message when the body is not JSON.
    }
    if (response.status === 401) {
      onUnauthorized?.();
    }
    throw new ApiError(message, response.status, issues);
  }

  if (response.status === 204) {
    return undefined as T;
  }

  return (await response.json()) as T;
}
