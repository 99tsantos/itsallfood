import { MaterialCommunityIcons } from "@expo/vector-icons";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { colors } from "../theme/colors";
import { ingredientCardBaseStyle } from "./ingredientCardStyles";

type AddIngredientCardProps = {
  onPress: () => void;
};

export default function AddIngredientCard({ onPress }: AddIngredientCardProps) {
  return (
    <Pressable style={styles.card} onPress={onPress}>
      <View style={styles.content}>
        <MaterialCommunityIcons
          name="plus"
          size={34}
          color={colors.vividOrange}
        />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    ...ingredientCardBaseStyle,
    backgroundColor: colors.paleOrange,
    borderColor: colors.vividOrange + "55",
    alignItems: "center",
    justifyContent: "center",
  },
  content: {
    alignItems: "center",
    justifyContent: "center",
  },
});
