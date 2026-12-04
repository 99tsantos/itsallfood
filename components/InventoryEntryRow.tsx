import type { ReactNode } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { color, space, text } from "../theme/tokens";

type InventoryEntryRowProps = {
  name: string;
  meta?: string | null;
  metaFallback?: string;
  /** Opens the row's action sheet. */
  onPress: () => void;
  /** Screen-reader label for the row's tap target. */
  actionsLabel: string;
  leading?: ReactNode;
  trailing?: ReactNode;
  checked?: boolean;
};

/**
 * One shopping-list or pantry row: a leading control, the name, and the
 * row's key value on the right. Everything else is in the row's sheet.
 */
export default function InventoryEntryRow({
  name,
  meta,
  metaFallback,
  onPress,
  actionsLabel,
  leading,
  trailing,
  checked = false,
}: InventoryEntryRowProps) {
  const metaText = meta || metaFallback;
  return (
    <View style={styles.row}>
      {leading}
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={actionsLabel}
        style={styles.body}
      >
        <Text style={[styles.name, checked && styles.nameChecked]}>{name}</Text>
        {metaText ? <Text style={styles.meta}>{metaText}</Text> : null}
      </Pressable>
      {trailing ? <View style={styles.trailing}>{trailing}</View> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.md,
    minHeight: 60,
    paddingVertical: space.sm,
  },
  body: {
    flex: 1,
    minHeight: 44,
    justifyContent: "center",
  },
  name: {
    ...text.bodyStrong,
    color: color.ink,
  },
  nameChecked: {
    textDecorationLine: "line-through",
    color: color.inkMuted,
  },
  meta: {
    ...text.caption,
    color: color.inkMuted,
    marginTop: 2,
  },
  trailing: {
    alignItems: "flex-end",
    gap: space.xs,
  },
});
