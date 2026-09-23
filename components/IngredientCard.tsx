import { MaterialIcons } from "@expo/vector-icons";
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
  onEditPress?: () => void;
};

export default function IngredientCard({
  ingredient,
  onPress,
  onEditPress,
}: IngredientCardProps) {
  return (
    <Pressable style={styles.card} onPress={onPress}>
      <Pressable
        style={styles.editButton}
        onPress={(event) => {
          event.stopPropagation();
          onEditPress?.();
        }}
        hitSlop={10}
      >
        <MaterialIcons name="edit" size={16} color={colors.darkNavy} />
      </Pressable>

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
    flexGrow: 1,
    flexBasis: "22%",
    minWidth: 110,
    minHeight: 84,
    height: 84,
    backgroundColor: colors.white,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: colors.dividerGray,
    shadowColor: colors.black,
    shadowOpacity: 0.04,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 2,
    marginBottom: 12,
    marginRight: 8,
    position: "relative",
  },
  content: {
    flex: 1,
    paddingHorizontal: 14,
    paddingTop: 12,
    paddingBottom: 12,
    justifyContent: "center",
  },
  editButton: {
    position: "absolute",
    top: 8,
    right: 8,
    width: 28,
    height: 28,
    borderRadius: 999,
    backgroundColor: colors.darkNavySoft,
    alignItems: "center",
    justifyContent: "center",
    zIndex: 1,
  },
  name: {
    color: colors.darkNavy,
    fontSize: 17,
    fontWeight: "700",
    marginBottom: 4,
  },
  category: {
    color: colors.mutedGray,
    fontSize: 12,
    fontWeight: "500",
  },
});
