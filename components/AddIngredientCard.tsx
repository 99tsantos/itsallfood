import { MaterialCommunityIcons } from "@expo/vector-icons";
import { Pressable, StyleSheet, View } from "react-native";

import { color } from "../theme/tokens";
import { ingredientCardBaseStyle } from "./ingredientCardStyles";

type AddIngredientCardProps = {
  onPress: () => void;
  label?: string;
};

export default function AddIngredientCard({
  onPress,
  label,
}: AddIngredientCardProps) {
  return (
    <Pressable
      style={styles.card}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
    >
      <View style={styles.content}>
        <MaterialCommunityIcons name="plus" size={34} color={color.onAccent} />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    ...ingredientCardBaseStyle,
    backgroundColor: color.accent,
    borderColor: color.accent,
    alignItems: "center",
    justifyContent: "center",
  },
  content: {
    alignItems: "center",
    justifyContent: "center",
  },
});
