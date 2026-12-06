import { useEffect, useRef } from "react";
import { Animated, Easing, Platform, useWindowDimensions } from "react-native";

import { motion } from "../theme/tokens";

/**
 * Slide-up for a bottom sheet inside a Modal with `animationType="none"`:
 * the backdrop appears at once and only the sheet rises from below the
 * screen. Spread the result into the sheet's `Animated.View` style.
 * Changing `replayKey` slides the sheet in again, for a sheet that swaps
 * its content (e.g. a list, then an editor for one row).
 */
export function useSheetSlideIn(visible: boolean, replayKey?: string | null) {
  const { height } = useWindowDimensions();
  const translateY = useRef(new Animated.Value(height)).current;

  // biome-ignore lint/correctness/useExhaustiveDependencies: replayKey only re-triggers the slide.
  useEffect(() => {
    if (!visible) return;
    translateY.setValue(height);
    Animated.timing(translateY, {
      toValue: 0,
      duration: motion.sheet,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: Platform.OS !== "web",
    }).start();
  }, [visible, height, translateY, replayKey]);

  return { transform: [{ translateY }] };
}
