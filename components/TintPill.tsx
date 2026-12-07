import type { StyleProp, ViewStyle } from "react-native";
import { Text, View } from "react-native";

import { makeStyles } from "../theme/ThemeProvider";
import { radius, space, text } from "../theme/tokens";

type TintPillProps = {
  label: string;
  style?: StyleProp<ViewStyle>;
};

/**
 * Decorative beet: pale beet fill with beet text. For pills, counts and
 * markers; never for actions (solid beet is the main action, see tokens).
 */
export default function TintPill({ label, style }: TintPillProps) {
  const styles = useStyles();
  return (
    <View style={[styles.pill, style]}>
      <Text style={styles.label} numberOfLines={1}>
        {label}
      </Text>
    </View>
  );
}

const useStyles = makeStyles((color) => ({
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
}));
