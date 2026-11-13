import { MaterialIcons } from "@expo/vector-icons";
import { Pressable, StyleSheet, Text, View } from "react-native";
import type { BaseIngredient } from "../apis/types";
import type { TranslationDictionary } from "../i18n";
import { colors } from "../theme/colors";
import { ingredientCardBaseStyle } from "./ingredientCardStyles";

export type IngredientCardData = BaseIngredient & {
  /** Price observations (newest first), when available. */
  prices?: import("../apis/ingredients").IngredientPrice[];
};

type IngredientCardProps = {
  ingredient: IngredientCardData;
  onPress?: () => void;
  onEditPress?: () => void;
  t?: TranslationDictionary;
};

export default function IngredientCard({
  ingredient,
  onPress,
  onEditPress,
  t,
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
        <Text style={styles.name} numberOfLines={2} ellipsizeMode="tail">
          {ingredient.name}
        </Text>
        <Text style={styles.category} numberOfLines={1} ellipsizeMode="tail">
          {ingredient.categoryRef?.name ||
            ingredient.category ||
            t?.common?.uncategorized}
        </Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    ...ingredientCardBaseStyle,
    backgroundColor: colors.white,
    borderColor: colors.dividerGray,
    shadowColor: colors.black,
    shadowOpacity: 0.04,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 2,
    position: "relative",
    overflow: "hidden",
  },
  content: {
    flex: 1,
    paddingHorizontal: 14,
    paddingTop: 12,
    paddingBottom: 12,
    paddingRight: 36,
    justifyContent: "center",
    overflow: "hidden",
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
    flexShrink: 1,
    overflow: "hidden",
  },
  category: {
    color: colors.mutedGray,
    fontSize: 12,
    fontWeight: "500",
    flexShrink: 1,
    overflow: "hidden",
  },
});
