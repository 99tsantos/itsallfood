import { Pressable, Text, View } from "react-native";
import type { TranslationDictionary } from "../i18n";
import { UNIT_LIST } from "../lib/units";
import { makeStyles } from "../theme/ThemeProvider";
import { fontFamily, radius, size } from "../theme/tokens";

type UnitPickerProps = {
  value: string | null;
  onSelect: (unit: string | null) => void;
  t: TranslationDictionary;
};

export default function UnitPicker({ value, onSelect, t }: UnitPickerProps) {
  const styles = useStyles();
  return (
    <View style={styles.container}>
      <Pressable
        onPress={() => onSelect(null)}
        style={[styles.chip, value === null && styles.chipSelected]}
      >
        <Text
          style={[styles.chipText, value === null && styles.chipTextSelected]}
        >
          {t.units.noUnit}
        </Text>
      </Pressable>
      {UNIT_LIST.map((unit) => {
        const selected = value === unit;
        const label = t.units[unit];
        return (
          <Pressable
            key={unit}
            onPress={() => onSelect(unit)}
            style={[styles.chip, selected && styles.chipSelected]}
          >
            <Text
              style={[styles.chipText, selected && styles.chipTextSelected]}
            >
              {label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const useStyles = makeStyles((color) => ({
  container: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: radius.sm,
    backgroundColor: color.tint,
    borderWidth: size.border,
    borderColor: color.controlBorder,
  },
  chipSelected: {
    backgroundColor: color.fill,
    borderColor: color.fill,
  },
  chipText: {
    fontSize: 13,
    fontFamily: fontFamily.semibold,
    color: color.ink,
  },
  chipTextSelected: {
    color: color.onFill,
  },
}));
