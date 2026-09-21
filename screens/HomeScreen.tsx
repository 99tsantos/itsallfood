import { StatusBar } from "expo-status-bar";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { Pressable, StyleSheet, View } from "react-native";

import { colors } from "../theme/colors";

type TabId = "items" | "shopping-list" | "pantry" | "recipes";

type HomeScreenProps = {
  activeTab: TabId;
  onTabChange: (tab: TabId) => void;
  children: React.ReactNode;
};

const navItems: Array<{ id: TabId; icon: string; label: string }> = [
  { id: "items", icon: "chef-hat", label: "Items" },
  { id: "shopping-list", icon: "cart-outline", label: "Cart" },
  { id: "pantry", icon: "silverware-fork-knife", label: "Pantry" },
  { id: "recipes", icon: "notebook-edit-outline", label: "Recipes" },
];

export default function HomeScreen({
  activeTab,
  onTabChange,
  children,
}: HomeScreenProps) {
  return (
    <View style={styles.container}>
      <StatusBar style="dark" />

      <View style={styles.screenContent}>{children}</View>

      <View style={styles.bottomNav}>
        {navItems.map((item, index) => (
          <Pressable
            key={item.id}
            style={[
              styles.navItem,
              activeTab === item.id && styles.navItemActive,
              index > 0 && styles.navItemWithDivider,
            ]}
            accessibilityRole="button"
            accessibilityLabel={item.label}
            onPress={() => onTabChange(item.id)}
          >
            <MaterialCommunityIcons
              name={item.icon as any}
              size={22}
              color={
                activeTab === item.id ? colors.vividOrange : colors.mutedGray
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
    shadowColor: "#000",
    shadowOpacity: 0.05,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: -4 },
    elevation: 8,
  },
  navItem: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 12,
    backgroundColor: "transparent",
  },
  navItemWithDivider: {
    borderLeftWidth: 1,
    borderLeftColor: colors.dividerGray,
  },
  navItemActive: {
    backgroundColor: colors.vividOrange + "1A",
  },
});
