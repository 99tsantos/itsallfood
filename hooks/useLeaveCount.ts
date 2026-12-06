import { useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";

/**
 * Counts how often the current route has lost focus. Tab routes stay mounted
 * (app/(tabs)/_layout.tsx declares every route), so a form would keep its
 * half-typed state after save, Close or Back. Pass the count as the screen's
 * `key` to get a fresh mount on the next visit, like a stack screen.
 */
export function useLeaveCount(): number {
  const [count, setCount] = useState(0);

  useFocusEffect(
    useCallback(() => {
      return () => setCount((current) => current + 1);
    }, []),
  );

  return count;
}
