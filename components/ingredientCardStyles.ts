import type { ViewStyle } from "react-native";

import { radius, size } from "../theme/tokens";

/**
 * Shared grid-card geometry for `IngredientCard` / `AddIngredientCard`.
 * Both cards used to redefine these dimensions independently.
 * Visual differences (background, border colour, shadow) stay on each card.
 */
export const ingredientCardBaseStyle: ViewStyle = {
  flexGrow: 1,
  flexBasis: "22%",
  minWidth: 110,
  minHeight: 84,
  height: 84,
  borderRadius: radius.md,
  borderWidth: size.border,
  marginBottom: 8,
  marginRight: 8,
};
