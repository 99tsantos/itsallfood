import { Pressable, StyleSheet, Text, View } from "react-native";

import { UNIT_LIST } from "../lib/units";
import type { TranslationDictionary } from "../i18n";
import { colors } from "../theme/colors";

type UnitPickerProps = {
  value: string | null;
  onSelect: (unit: string | null) => void;
  t: TranslationDictionary;
};

export default function UnitPicker({ value, onSelect, t }: UnitPickerProps) {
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
        const label =
          (t.units as Record<string, string>)[unit] ?? unit;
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

const styles = StyleSheet.create({
  container: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: colors.paleOrange,
    borderWidth: 1,
    borderColor: colors.dividerGray,
  },
  chipSelected: {
    backgroundColor: colors.vividOrange,
    borderColor: colors.vividOrange,
  },
  chipText: {
    fontSize: 13,
    fontWeight: "600",
    color: colors.vividOrange,
  },
  chipTextSelected: {
    color: colors.white,
  },
});
