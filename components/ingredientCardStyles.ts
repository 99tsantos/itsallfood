import type { ViewStyle } from "react-native";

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
  borderRadius: 18,
  borderWidth: 1,
  marginBottom: 12,
  marginRight: 8,
};
