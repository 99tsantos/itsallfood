import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { Pressable } from "react-native";

import { goBackOr } from "../lib/navigation";
import { makeStyles, useTheme } from "../theme/ThemeProvider";
import { radius, size } from "../theme/tokens";

type BackButtonProps = {
  fallbackHref: "/products" | "/recipes" | "/settings";
  label: string;
  /** Light outline for use on the herb band. */
  onBand?: boolean;
};

export default function BackButton({
  fallbackHref,
  label,
  onBand,
}: BackButtonProps) {
  const styles = useStyles();
  const { color } = useTheme();
  const router = useRouter();

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={8}
      onPress={() => goBackOr(router, fallbackHref)}
      style={[styles.button, onBand && styles.buttonOnBand]}
    >
      <MaterialCommunityIcons
        name="arrow-left"
        size={22}
        color={onBand ? color.onBand : color.ink}
      />
    </Pressable>
  );
}

const useStyles = makeStyles((color) => ({
  button: {
    width: size.touch,
    height: size.touch,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: color.ground,
    borderWidth: size.border,
    borderColor: color.controlBorder,
    borderRadius: radius.sm,
  },
  buttonOnBand: {
    backgroundColor: "transparent",
    borderColor: color.onBandMuted,
  },
}));
