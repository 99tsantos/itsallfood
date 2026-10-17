import { useState } from "react";
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";

import type { TranslationDictionary } from "../i18n";
import { colors } from "../theme/colors";
import UnitPicker from "./UnitPicker";

export type StapleSettings = {
  isStaple: boolean;
  stapleFloorQty: number | null;
  stapleFloorUnit: string | null;
};

type StapleEditorProps = {
  t: TranslationDictionary;
  initial: StapleSettings;
  saving?: boolean;
  onSave: (settings: StapleSettings) => void;
  onCancel: () => void;
};

export default function StapleEditor({
  t,
  initial,
  saving = false,
  onSave,
  onCancel,
}: StapleEditorProps) {
  const [isStaple, setIsStaple] = useState(initial.isStaple);
  const [floorText, setFloorText] = useState(
    initial.stapleFloorQty != null ? String(initial.stapleFloorQty) : "",
  );
  const [floorUnit, setFloorUnit] = useState<string | null>(
    initial.stapleFloorUnit ?? null,
  );

  const parsedFloor = floorText.trim()
    ? Number(floorText.trim().replace(",", "."))
    : null;
  const floorValid =
    parsedFloor === null || (Number.isFinite(parsedFloor) && parsedFloor > 0);
  const hasFloor = parsedFloor !== null && floorValid;
  const canSave = saving ? false : floorValid;

  const handleSave = () => {
    if (!canSave) return;
    // Keep the floor even when the staple flag is off — it's ignored, not lost.
    onSave({
      isStaple,
      stapleFloorQty: hasFloor ? parsedFloor : null,
      stapleFloorUnit: hasFloor ? floorUnit : null,
    });
  };

  return (
    <View style={styles.container}>
      <Pressable
        onPress={() => setIsStaple((current) => !current)}
        style={[styles.toggle, isStaple && styles.toggleSelected]}
      >
        <Text
          style={[styles.toggleText, isStaple && styles.toggleTextSelected]}
        >
          {t.pantry.staple}
        </Text>
      </Pressable>

      {isStaple ? (
        <>
          <Text style={styles.label}>{t.pantry.stapleFloor}</Text>
          <TextInput
            value={floorText}
            onChangeText={setFloorText}
            placeholder={t.units.quantityOptional}
            placeholderTextColor={colors.darkNavyPlaceholder}
            keyboardType="decimal-pad"
            style={styles.input}
          />
          <UnitPicker value={floorUnit} onSelect={setFloorUnit} t={t} />
        </>
      ) : null}

      <View style={styles.actions}>
        <Pressable onPress={onCancel} style={styles.cancelButton}>
          <Text style={styles.cancelText}>{t.common.close}</Text>
        </Pressable>
        <Pressable
          onPress={handleSave}
          disabled={!canSave}
          style={[styles.saveButton, !canSave && styles.saveButtonDisabled]}
        >
          <Text style={styles.saveText}>
            {saving ? t.common.saving : t.common.saveChanges}
          </Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.dividerGray,
    borderRadius: 12,
    padding: 12,
    marginTop: 8,
    gap: 10,
  },
  toggle: {
    alignSelf: "flex-start",
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: colors.offWhite,
    borderWidth: 1,
    borderColor: colors.dividerGray,
  },
  toggleSelected: {
    backgroundColor: colors.vividOrange,
    borderColor: colors.vividOrange,
  },
  toggleText: {
    fontSize: 13,
    fontWeight: "700",
    color: colors.darkNavy,
  },
  toggleTextSelected: {
    color: colors.white,
  },
  label: {
    fontSize: 13,
    fontWeight: "600",
    color: colors.darkNavy,
  },
  input: {
    backgroundColor: colors.offWhite,
    borderWidth: 1,
    borderColor: colors.dividerGray,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: colors.darkNavy,
  },
  actions: {
    flexDirection: "row",
    justifyContent: "flex-end",
    gap: 8,
  },
  cancelButton: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.dividerGray,
  },
  cancelText: {
    fontSize: 13,
    fontWeight: "600",
    color: colors.darkNavy,
  },
  saveButton: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: colors.vividOrange,
  },
  saveButtonDisabled: {
    backgroundColor: colors.dividerGray,
  },
  saveText: {
    fontSize: 13,
    fontWeight: "700",
    color: colors.white,
  },
});
