import { StatusBar } from "expo-status-bar";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { Pressable, StyleSheet, View } from "react-native";

import { type TranslationDictionary } from "../i18n";
import { colors } from "../theme/colors";

type TabId =
  | "ingredients"
  | "shopping-list"
  | "pantry"
  | "recipes"
  | "settings";

type HomeScreenProps = {
  activeTab: TabId;
  onTabChange: (tab: TabId) => void;
  children: React.ReactNode;
  t: TranslationDictionary;
};

export default function HomeScreen({
  activeTab,
  onTabChange,
  children,
  t,
}: HomeScreenProps) {
  const navIngredients: Array<{ id: TabId; icon: string; label: string }> = [
    { id: "ingredients", icon: "chef-hat", label: t.nav.ingredients },
    { id: "shopping-list", icon: "cart-outline", label: t.nav.cart },
    { id: "pantry", icon: "silverware-fork-knife", label: t.nav.pantry },
    { id: "recipes", icon: "notebook-edit-outline", label: t.nav.recipes },
    { id: "settings", icon: "cog-outline", label: t.nav.settings },
  ];

  return (
    <View style={styles.container}>
      <StatusBar style="dark" />

      <View style={styles.screenContent}>{children}</View>

      <View style={styles.bottomNav}>
        {navIngredients.map((ingredient, index) => (
          <Pressable
            key={ingredient.id}
            style={[
              styles.navIngredient,
              activeTab === ingredient.id && styles.navIngredientActive,
              index > 0 && styles.navIngredientWithDivider,
            ]}
            accessibilityRole="button"
            accessibilityLabel={ingredient.label}
            onPress={() => onTabChange(ingredient.id)}
          >
            <MaterialCommunityIcons
              name={ingredient.icon as any}
              size={22}
              color={
                activeTab === ingredient.id
                  ? colors.vividOrange
                  : colors.mutedGray
              }
            />
          </Pressable>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.offWhite,
  },
  screenContent: {
    flex: 1,
  },
  bottomNav: {
    height: 72,
    backgroundColor: colors.offWhite,
    borderTopWidth: 1,
    borderTopColor: colors.dividerGray,
    flexDirection: "row",
    alignItems: "stretch",
    shadowColor: colors.black,
    shadowOpacity: 0.05,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: -4 },
    elevation: 8,
  },
  navIngredient: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 12,
    backgroundColor: "transparent",
  },
  navIngredientWithDivider: {
    borderLeftWidth: 1,
    borderLeftColor: colors.dividerGray,
  },
  navIngredientActive: {
    backgroundColor: colors.orangeSoftTint,
  },
});
