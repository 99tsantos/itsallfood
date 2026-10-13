import Toast from "react-native-toast-message";

import { ApiError } from "../apis/client";

export function showApiError(error: unknown, fallback: string): void {
  if (error instanceof ApiError) {
    if (error.status === 0) {
      Toast.show({ type: "error", text1: fallback, text2: error.message });
      return;
    }
    const detail = error.issues?.length
      ? error.issues.map((issue) => issue.message).join(", ")
      : undefined;
    Toast.show({
      type: "error",
      text1: error.message || fallback,
      text2: detail,
    });
    return;
  }

  Toast.show({
    type: "error",
    text1: fallback,
    text2: error instanceof Error ? error.message : undefined,
  });
}
