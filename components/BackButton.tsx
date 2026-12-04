import { MaterialIcons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { Pressable, StyleSheet } from "react-native";

import { color, radius, size } from "../theme/tokens";

type BackButtonProps = {
  fallbackHref: "/ingredients" | "/recipes" | "/settings";
  label: string;
  /** Light outline for use on the herb band. */
  onBand?: boolean;
};

export default function BackButton({
  fallbackHref,
  label,
  onBand,
}: BackButtonProps) {
  const router = useRouter();

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={8}
      onPress={() => {
        if (router.canGoBack()) {
          router.back();
        } else {
          router.replace(fallbackHref);
        }
      }}
      style={[styles.button, onBand && styles.buttonOnBand]}
    >
      <MaterialIcons
        name="arrow-back"
        size={22}
        color={onBand ? color.onInk : color.ink}
      />
    </Pressable>
  );
}

const styles = StyleSheet.create({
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
    borderColor: color.onInkMuted,
  },
});
