import type { StyleProp, ViewStyle } from "react-native";
import { StyleSheet, Text, View } from "react-native";

import { color, radius, space, text } from "../theme/tokens";

type TintPillProps = {
  label: string;
  style?: StyleProp<ViewStyle>;
};

/**
 * Decorative beet: pale beet fill with beet text. For pills, counts and
 * markers; never for actions (solid beet is the main action, see tokens).
 */
export default function TintPill({ label, style }: TintPillProps) {
  return (
    <View style={[styles.pill, style]}>
      <Text style={styles.label} numberOfLines={1}>
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  pill: {
    alignSelf: "flex-start",
    backgroundColor: color.accentTint,
    borderRadius: radius.sm,
    paddingHorizontal: space.sm,
    paddingVertical: 2,
  },
  label: {
    ...text.label,
    color: color.accentText,
  },
});
