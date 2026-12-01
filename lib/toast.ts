import Toast from "react-native-toast-message";

import { ApiError } from "../apis/client";
import { getActiveTranslations } from "../i18n";

export function showSuccess(message: string): void {
  Toast.show({ type: "success", text1: message });
}

// For errors the app explains itself (translated copy instead of the
// server's English message).
export function showError(message: string): void {
  Toast.show({ type: "error", text1: message });
}

// Shows a failed request in the app's language. The server's `error` text is
// English and meant for logs, so it is never shown: callers pass the
// localized `fallback`, or map a known status to a specific message first.
export function showApiError(error: unknown, fallback: string): void {
  const { errors } = getActiveTranslations().common;

  if (error instanceof ApiError && error.status === 0) {
    Toast.show({ type: "error", text1: fallback, text2: errors.network });
    return;
  }
  if (error instanceof ApiError && error.status === 429) {
    Toast.show({ type: "error", text1: errors.tooManyRequests });
    return;
  }

  Toast.show({ type: "error", text1: fallback });
}
