import { MaterialCommunityIcons } from "@expo/vector-icons";
import { Tabs, usePathname, useRouter } from "expo-router";
import { Pressable, StyleSheet, View } from "react-native";

import { color, size } from "../../theme/tokens";
import { useAppLanguage } from "../_layout";

export { useAppLanguage } from "../_layout";

const tabItems = [
  { id: "ingredients", icon: "chef-hat", labelKey: "ingredients" },
  { id: "shopping-list", icon: "cart-outline", labelKey: "shoppingList" },
  { id: "pantry", icon: "silverware-fork-knife", labelKey: "pantry" },
  { id: "recipes", icon: "notebook-edit-outline", labelKey: "recipes" },
  { id: "expenses", icon: "cash", labelKey: "expenses" },
  { id: "settings", icon: "cog-outline", labelKey: "settings" },
] as const;

export default function TabLayout() {
  const pathname = usePathname();
  const router = useRouter();
  const { t } = useAppLanguage();

  const activeTab = pathname.startsWith("/settings")
    ? "settings"
    : pathname.startsWith("/pantry")
      ? "pantry"
      : pathname.startsWith("/shopping-list")
        ? "shopping-list"
        : pathname.startsWith("/recipes")
          ? "recipes"
          : pathname.startsWith("/expenses")
            ? "expenses"
            : "ingredients";

  return (
    <View style={styles.container}>
      <View style={styles.screenContent}>
        <Tabs
          screenOptions={{
            headerShown: false,
            tabBarStyle: { display: "none" },
          }}
        >
          <Tabs.Screen name="ingredients" />
          <Tabs.Screen name="ingredients/[id]" options={{ href: null }} />
          <Tabs.Screen name="shopping-list" />
          <Tabs.Screen name="pantry" />
          <Tabs.Screen name="recipes" />
          <Tabs.Screen name="expenses" />
          <Tabs.Screen name="settings" />
          <Tabs.Screen name="recipes/[id]" options={{ href: null }} />
          <Tabs.Screen name="recipes/new" options={{ href: null }} />
          <Tabs.Screen name="recipes/[id]/edit" options={{ href: null }} />
          <Tabs.Screen
            name="settings/manage-categories"
            options={{ href: null }}
          />
          <Tabs.Screen
            name="settings/manage-supermarkets"
            options={{ href: null }}
          />
        </Tabs>
      </View>

      <View style={styles.bottomNav}>
        {tabItems.map((tab) => {
          const isActive = activeTab === tab.id;

          return (
            <Pressable
              key={tab.id}
              style={[styles.navItem, isActive && styles.navItemActive]}
              accessibilityRole="button"
              accessibilityLabel={t.nav[tab.labelKey]}
              accessibilityState={{ selected: isActive }}
              onPress={() => router.replace(`/${tab.id}`)}
            >
              <MaterialCommunityIcons
                name={tab.icon}
                size={22}
                color={isActive ? color.onInk : color.inkMuted}
              />
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: color.ground,
  },
  screenContent: {
    flex: 1,
  },
  bottomNav: {
    height: 64,
    backgroundColor: color.ground,
    borderTopWidth: size.hairline,
    borderTopColor: color.line,
    flexDirection: "row",
    alignItems: "stretch",
  },
  navItem: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  navItemActive: {
    backgroundColor: color.ink,
  },
});
