import { MaterialIcons } from "@expo/vector-icons";
import { Pressable, StyleSheet, View } from "react-native";

import type { IngredientStatus } from "../apis/types";
import { colors } from "../theme/colors";

type IngredientStatusIconProps = {
  status: IngredientStatus;
  onAddToPantry?: () => void;
  onAddToShoppingList?: () => void;
};

export default function IngredientStatusIcon({
  status,
  onAddToPantry,
  onAddToShoppingList,
}: IngredientStatusIconProps) {
  return (
    <View style={styles.badges}>
      {status.inPantry ? (
        <View style={styles.badge}>
          <MaterialIcons
            name="check-circle"
            size={18}
            color={colors.successGreen}
          />
        </View>
      ) : onAddToPantry ? (
        <Pressable onPress={onAddToPantry} hitSlop={8} style={styles.badge}>
          <MaterialIcons
            name="add-circle-outline"
            size={18}
            color={colors.vividOrange}
          />
        </Pressable>
      ) : null}

      {status.inShoppingList ? (
        <View style={styles.badge}>
          <MaterialIcons
            name="shopping-cart"
            size={18}
            color={colors.vividOrange}
          />
        </View>
      ) : onAddToShoppingList ? (
        <Pressable
          onPress={onAddToShoppingList}
          hitSlop={8}
          style={styles.badge}
        >
          <MaterialIcons
            name="add-shopping-cart"
            size={18}
            color={colors.vividOrange}
          />
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  badges: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  badge: {
    padding: 2,
  },
});
