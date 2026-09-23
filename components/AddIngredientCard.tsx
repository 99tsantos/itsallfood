import { MaterialCommunityIcons } from "@expo/vector-icons";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { colors } from "../theme/colors";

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
    flexGrow: 1,
    flexBasis: "22%",
    minWidth: 110,
    minHeight: 84,
    height: 84,
    backgroundColor: colors.paleOrange,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: colors.vividOrange + "55",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 12,
    marginRight: 8,
  },
  content: {
    alignItems: "center",
    justifyContent: "center",
  },
});
