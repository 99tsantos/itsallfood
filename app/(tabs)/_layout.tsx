import { MaterialCommunityIcons } from "@expo/vector-icons";
import { Tabs, usePathname, useRouter } from "expo-router";
import { Pressable, View } from "react-native";

import { makeStyles, useTheme } from "../../theme/ThemeProvider";
import { size } from "../../theme/tokens";
import { useAppLanguage } from "../_layout";

export { useAppLanguage } from "../_layout";

const tabItems = [
  { id: "products", icon: "basket-outline", labelKey: "products" },
  { id: "shopping-list", icon: "cart-outline", labelKey: "shoppingList" },
  { id: "pantry", icon: "silverware-fork-knife", labelKey: "pantry" },
  { id: "recipes", icon: "notebook-edit-outline", labelKey: "recipes" },
  { id: "expenses", icon: "cash", labelKey: "expenses" },
  { id: "settings", icon: "cog-outline", labelKey: "settings" },
] as const;

export default function TabLayout() {
  const styles = useStyles();
  const { color } = useTheme();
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
            : "products";

  return (
    <View style={styles.container}>
      <View style={styles.screenContent}>
        <Tabs
          // Back returns to the previous screen, not the first tab.
          backBehavior="history"
          screenOptions={{
            headerShown: false,
            tabBarStyle: { display: "none" },
          }}
        >
          {/* expo-router 58 sends a focused hidden (`href: null`) or
              undeclared screen back to the first tab, so every route is
              declared plainly. The bar itself is hidden; the custom nav
              below only links the six top-level tabs. */}
          <Tabs.Screen name="products" />
          <Tabs.Screen name="products/[id]" />
          <Tabs.Screen name="shopping-list" />
          <Tabs.Screen name="pantry" />
          <Tabs.Screen name="recipes" />
          <Tabs.Screen name="expenses" />
          <Tabs.Screen name="settings" />
          <Tabs.Screen name="recipes/[id]" />
          <Tabs.Screen name="recipes/new" />
          <Tabs.Screen name="recipes/import" />
          <Tabs.Screen name="recipes/[id]/edit" />
          <Tabs.Screen name="settings/manage-categories" />
          <Tabs.Screen name="settings/manage-supermarkets" />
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
                color={isActive ? color.onFill : color.inkMuted}
              />
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const useStyles = makeStyles((color) => ({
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
    backgroundColor: color.fill,
  },
}));
