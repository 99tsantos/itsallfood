import { Pressable, StyleSheet, Text, View } from "react-native";

import { colors } from "../theme/colors";

export type IngredientCardData = {
  id: string;
  name: string;
  category?: string | null;
  unit?: string | null;
  price?: number | null;
  supermarket?: string | null;
};

type IngredientCardProps = {
  ingredient: IngredientCardData;
  onPress?: () => void;
};

export default function IngredientCard({
  ingredient,
  onPress,
}: IngredientCardProps) {
  return (
    <Pressable style={styles.card} onPress={onPress}>
      <View style={styles.content}>
        <Text style={styles.name}>{ingredient.name}</Text>
        <Text style={styles.category}>
          {ingredient.category || "Uncategorized"}
        </Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    flexBasis: "48%",
    minHeight: 120,
    backgroundColor: "#ffffff",
    borderRadius: 18,
    borderWidth: 1,
    borderColor: colors.dividerGray,
    shadowColor: "#000",
    shadowOpacity: 0.04,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 2,
    marginBottom: 12,
  },
  content: {
    flex: 1,
    padding: 16,
    justifyContent: "center",
  },
  name: {
    color: colors.darkNavy,
    fontSize: 18,
    fontWeight: "700",
    marginBottom: 6,
  },
  category: {
    color: colors.mutedGray,
    fontSize: 13,
    fontWeight: "500",
  },
});
