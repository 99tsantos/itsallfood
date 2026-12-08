import { MaterialCommunityIcons } from "@expo/vector-icons";
import { Tabs, usePathname, useRouter } from "expo-router";
import { useEffect, useRef } from "react";
import { Pressable, Text, View } from "react-native";

import { makeStyles, useTheme } from "../../theme/ThemeProvider";
import { size, space, text } from "../../theme/tokens";
import { useAppLanguage } from "../_layout";

export { useAppLanguage } from "../_layout";

// Five tabs, each with a visible label. Settings is reached from the gear
// on the Products band. `shortKey` is the visible label when the full name
// is too long for a fifth of the bar; screen readers get the full name.
const tabItems = [
  { id: "products", icon: "basket-outline", labelKey: "products" },
  {
    id: "shopping-list",
    icon: "cart-outline",
    labelKey: "shoppingList",
    shortKey: "shoppingListShort",
  },
  { id: "pantry", icon: "fridge-outline", labelKey: "pantry" },
  { id: "recipes", icon: "book-open-variant", labelKey: "recipes" },
  { id: "expenses", icon: "wallet-outline", labelKey: "expenses" },
] as const;

type TabId = (typeof tabItems)[number]["id"];

export default function TabLayout() {
  const styles = useStyles();
  const { color } = useTheme();
  const pathname = usePathname();
  const router = useRouter();
  const { t } = useAppLanguage();

  // Settings belongs to no tab, so nothing is highlighted there.
  const activeTab: TabId | null = pathname.startsWith("/settings")
    ? null
    : pathname.startsWith("/pantry")
      ? "pantry"
      : pathname.startsWith("/shopping-list")
        ? "shopping-list"
        : pathname.startsWith("/recipes")
          ? "recipes"
          : pathname.startsWith("/expenses")
            ? "expenses"
            : "products";

  // The last screen seen in each tab, so switching back returns there
  // (e.g. the recipe you had open). Tapping the active tab goes to its top.
  const lastPathByTab = useRef<Partial<Record<TabId, string>>>({});
  useEffect(() => {
    if (activeTab) {
      lastPathByTab.current[activeTab] = pathname;
    }
  }, [activeTab, pathname]);

  const openTab = (id: TabId) => {
    const target =
      id === activeTab ? `/${id}` : (lastPathByTab.current[id] ?? `/${id}`);
    // biome-ignore lint/suspicious/noExplicitAny: a remembered pathname is a valid route but not a typed Href.
    router.navigate(target as any);
  };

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
              below only links the five top-level tabs. */}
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

      <View style={styles.bottomNav} accessibilityRole="tablist">
        {tabItems.map((tab) => {
          const isActive = activeTab === tab.id;

          return (
            <Pressable
              key={tab.id}
              style={[styles.navItem, isActive && styles.navItemActive]}
              accessibilityRole="tab"
              accessibilityLabel={t.nav[tab.labelKey]}
              accessibilityState={{ selected: isActive }}
              onPress={() => openTab(tab.id)}
            >
              <MaterialCommunityIcons
                name={tab.icon}
                size={22}
                color={isActive ? color.onFill : color.inkMuted}
              />
              <Text
                style={[styles.navLabel, isActive && styles.navLabelActive]}
                numberOfLines={1}
                maxFontSizeMultiplier={1.3}
              >
                {"shortKey" in tab ? t.nav[tab.shortKey] : t.nav[tab.labelKey]}
              </Text>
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
    minHeight: 64,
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
    gap: space.xs / 2,
    paddingVertical: space.sm,
    paddingHorizontal: space.xs,
  },
  navItemActive: {
    backgroundColor: color.fill,
  },
  navLabel: {
    ...text.caption,
    color: color.inkMuted,
  },
  navLabelActive: {
    ...text.label,
    color: color.onFill,
  },
}));
