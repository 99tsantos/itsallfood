import { MaterialCommunityIcons } from "@expo/vector-icons";
import { Pressable, Text, View } from "react-native";

import type { ProductStockActions } from "../hooks/useProductStockActions";
import type { TranslationDictionary } from "../i18n";
import { makeStyles, useTheme } from "../theme/ThemeProvider";
import { radius, size, space, text } from "../theme/tokens";

type ProductStockButtonsProps = {
  actions: ProductStockActions;
  t: TranslationDictionary;
};

/**
 * "Add to list" (the main action, solid beet) and "Add to pantry" (outlined).
 * When the product is already there, the button says so and is disabled.
 */
export default function ProductStockButtons({
  actions,
  t,
}: ProductStockButtonsProps) {
  const styles = useStyles();
  const { color } = useTheme();
  const listDisabled =
    actions.inList || actions.addingToList || !actions.listReady;
  const pantryDisabled = actions.inPantry || actions.addingToPantry;

  return (
    <View style={styles.row}>
      <Pressable
        onPress={() => void actions.addToList()}
        disabled={listDisabled}
        accessibilityRole="button"
        accessibilityState={{ disabled: listDisabled }}
        style={({ pressed }) => [
          styles.button,
          actions.inList ? styles.done : styles.primary,
          pressed && !listDisabled && styles.primaryPressed,
        ]}
      >
        <MaterialCommunityIcons
          name={actions.inList ? "check" : "cart-plus"}
          size={size.icon}
          color={actions.inList ? color.ink : color.onAccent}
        />
        <Text
          style={[
            styles.label,
            actions.inList ? styles.labelDone : styles.labelPrimary,
          ]}
        >
          {actions.inList ? t.shoppingList.alreadyInList : t.products.addToList}
        </Text>
      </Pressable>

      <Pressable
        onPress={() => void actions.addToPantry()}
        disabled={pantryDisabled}
        accessibilityRole="button"
        accessibilityState={{ disabled: pantryDisabled }}
        style={({ pressed }) => [
          styles.button,
          actions.inPantry ? styles.done : styles.secondary,
          pressed && !pantryDisabled && styles.secondaryPressed,
        ]}
      >
        <MaterialCommunityIcons
          name={actions.inPantry ? "check" : "fridge-outline"}
          size={size.icon}
          color={color.ink}
        />
        <Text style={[styles.label, styles.labelDone]}>
          {actions.inPantry ? t.pantry.alreadyInPantry : t.products.addToPantry}
        </Text>
      </Pressable>
    </View>
  );
}

const useStyles = makeStyles((color) => ({
  row: {
    flexDirection: "row",
    gap: space.sm,
    marginBottom: space.lg,
  },
  button: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: space.xs,
    minHeight: size.touch,
    paddingHorizontal: space.sm,
    borderRadius: radius.md,
    borderWidth: size.border,
  },
  primary: {
    backgroundColor: color.accent,
    borderColor: color.accent,
  },
  primaryPressed: {
    backgroundColor: color.accentPressed,
    borderColor: color.accentPressed,
  },
  secondary: {
    backgroundColor: color.ground,
    borderColor: color.controlBorder,
  },
  secondaryPressed: {
    backgroundColor: color.tintPressed,
  },
  done: {
    backgroundColor: color.tint,
    borderColor: color.tint,
  },
  label: {
    ...text.button,
  },
  labelPrimary: {
    color: color.onAccent,
  },
  labelDone: {
    color: color.ink,
  },
}));
