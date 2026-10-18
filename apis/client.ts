const DEFAULT_API_BASE_URL = "http://localhost:4000";
const rawApiBaseUrl =
  process.env.EXPO_PUBLIC_API_URL?.trim() || DEFAULT_API_BASE_URL;

export const API_BASE_URL = rawApiBaseUrl.replace(/\/+$/, "");

const apiKey = process.env.EXPO_PUBLIC_API_KEY?.trim() || null;

if (!apiKey && process.env.NODE_ENV !== "production") {
  console.warn(
    "EXPO_PUBLIC_API_KEY is not set – API requests will miss x-api-key",
  );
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

  if (apiKey && !headers.has("x-api-key")) {
    headers.set("x-api-key", apiKey);
  }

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

  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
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
    throw new ApiError(message, response.status, issues);
  }

  if (response.status === 204) {
    return undefined as T;
  }

  return (await response.json()) as T;
}
