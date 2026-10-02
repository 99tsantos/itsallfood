import { MaterialIcons } from "@expo/vector-icons";
import type { ReactNode } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { colors } from "../theme/colors";

type InventoryEntryRowProps = {
  name: string;
  meta?: string | null;
  metaFallback: string;
  onRemove: () => void;
  leading?: ReactNode;
  trailing?: ReactNode;
};

export default function InventoryEntryRow({
  name,
  meta,
  metaFallback,
  onRemove,
  leading,
  trailing,
}: InventoryEntryRowProps) {
  return (
    <View style={styles.listItem}>
      {leading}
      <View style={styles.listItemText}>
        <Text style={styles.listItemName}>{name}</Text>
        <Text style={styles.listItemMeta}>{meta || metaFallback}</Text>
      </View>
      {trailing}
      <Pressable onPress={onRemove} hitSlop={8} style={styles.removeButton}>
        <MaterialIcons name="close" size={18} color={colors.vividOrange} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  listItem: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.offWhite,
    borderRadius: 12,
    paddingVertical: 10,
    paddingHorizontal: 12,
  },
  listItemText: {
    flex: 1,
  },
  listItemName: {
    fontSize: 15,
    fontWeight: "600",
    color: colors.darkNavy,
  },
  listItemMeta: {
    marginTop: 2,
    fontSize: 12,
    color: colors.mutedGray,
  },
  removeButton: {
    width: 28,
    height: 28,
    borderRadius: 999,
    alignItems: "center",
    justifyContent: "center",
    marginLeft: 8,
  },
});
