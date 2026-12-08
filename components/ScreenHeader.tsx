import type { ReactNode } from "react";
import { Pressable, Text, View } from "react-native";

import { makeStyles } from "../theme/ThemeProvider";
import { radius, size, space, text } from "../theme/tokens";

type ScreenHeaderProps = {
  title: string;
  /** Shown before the title, e.g. a back button. */
  leading?: ReactNode;
  /** Shown at the end of the title row, e.g. icon buttons. */
  trailing?: ReactNode;
  /** Band content under the title: chips, a search field, the estimate. */
  children?: ReactNode;
};

/** The herb band at the top of every screen, holding its title. */
export default function ScreenHeader({
  title,
  leading,
  trailing,
  children,
}: ScreenHeaderProps) {
  const styles = useStyles();
  return (
    <View style={styles.band}>
      <View style={styles.titleRow}>
        {leading}
        <Text style={styles.title} accessibilityRole="header">
          {title}
        </Text>
        {trailing}
      </View>
      {children}
    </View>
  );
}

type HeaderChipProps = {
  label: string;
  onPress: () => void;
  selected?: boolean;
};

/** A chip that sits on the herb band. */
export function HeaderChip({ label, onPress, selected }: HeaderChipProps) {
  const styles = useStyles();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: !!selected }}
      hitSlop={space.sm}
      style={[styles.chip, selected && styles.chipSelected]}
    >
      <Text style={[styles.chipText, selected && styles.chipTextSelected]}>
        {label}
      </Text>
    </Pressable>
  );
}

/** Square icon button for the band's title row. */
export function HeaderIconButton({
  children,
  onPress,
  label,
}: {
  children: ReactNode;
  onPress: () => void;
  label: string;
}) {
  const styles = useStyles();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={styles.iconButton}
    >
      {children}
    </Pressable>
  );
}

const useStyles = makeStyles((color) => ({
  band: {
    backgroundColor: color.band,
    paddingHorizontal: space.lg,
    paddingTop: space.xl,
    paddingBottom: space.lg,
    gap: space.md,
  },
  titleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.sm,
  },
  title: {
    ...text.title,
    color: color.onBand,
    flex: 1,
  },
  chip: {
    borderWidth: size.border,
    borderColor: color.onBandMuted,
    borderRadius: radius.sm,
    paddingHorizontal: space.md,
    paddingVertical: 6,
    alignSelf: "flex-start",
  },
  chipSelected: {
    backgroundColor: color.onBand,
    borderColor: color.onBand,
  },
  chipText: {
    ...text.label,
    color: color.onBand,
  },
  // The selected chip is filled with `onBand` (white in both schemes), so its
  // text is the band colour; `ink` turns pale in dark mode and would vanish.
  chipTextSelected: {
    color: color.band,
  },
  iconButton: {
    width: size.touch,
    height: size.touch,
    borderRadius: radius.sm,
    borderWidth: size.border,
    borderColor: color.onBandMuted,
    alignItems: "center",
    justifyContent: "center",
  },
}));
