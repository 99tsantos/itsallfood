import { useEffect, useRef } from "react";
import { Animated } from "react-native";

/**
 * Shared bottom-sheet slide animation.
 *
 * The open/close spring used to be copy-pasted in `IngredientsScreen`,
 * `PantryScreen`, `ShoppingListScreen` and `useIngredientCreateSheet`.
 * Pass the sheet's open flag and use the returned value as the sheet's
 * `translateY`.
 */
export function useBottomSheetAnimation(open: boolean) {
  const translateY = useRef(new Animated.Value(360)).current;

  useEffect(() => {
    if (!open) {
      Animated.spring(translateY, {
        toValue: 360,
        useNativeDriver: true,
        tension: 80,
        friction: 12,
      }).start();
      return;
    }

    translateY.setValue(360);
    Animated.spring(translateY, {
      toValue: 0,
      useNativeDriver: true,
      tension: 80,
      friction: 12,
    }).start();
  }, [open, translateY]);

  return translateY;
}
