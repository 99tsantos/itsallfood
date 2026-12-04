import { MaterialIcons } from "@expo/vector-icons";
import { Pressable, StyleSheet, Text, View } from "react-native";
import type { BaseIngredient } from "../apis/types";
import type { TranslationDictionary } from "../i18n";
import { color, fontFamily, radius } from "../theme/tokens";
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
        <MaterialIcons name="edit" size={16} color={color.ink} />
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
    backgroundColor: color.ground,
    borderColor: color.controlBorder,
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
    borderRadius: radius.sm,
    backgroundColor: color.tint,
    alignItems: "center",
    justifyContent: "center",
    zIndex: 1,
  },
  name: {
    color: color.ink,
    fontSize: 16,
    fontFamily: fontFamily.semibold,
    marginBottom: 4,
    flexShrink: 1,
    overflow: "hidden",
  },
  category: {
    color: color.inkMuted,
    fontSize: 13,
    fontFamily: fontFamily.regular,
    flexShrink: 1,
    overflow: "hidden",
  },
});
