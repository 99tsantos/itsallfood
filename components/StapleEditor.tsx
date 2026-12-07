import { useState } from "react";
import { Pressable, Text, TextInput, View } from "react-native";

import type { TranslationDictionary } from "../i18n";
import { makeStyles, useTheme } from "../theme/ThemeProvider";
import { radius, size, space, text } from "../theme/tokens";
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
  const styles = useStyles();
  const { color } = useTheme();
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
        accessibilityRole="switch"
        accessibilityState={{ checked: isStaple }}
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
            placeholderTextColor={color.inkPlaceholder}
            keyboardType="decimal-pad"
            style={styles.input}
          />
          <UnitPicker value={floorUnit} onSelect={setFloorUnit} t={t} />
        </>
      ) : null}

      <View style={styles.actions}>
        <Pressable
          accessibilityRole="button"
          onPress={onCancel}
          style={styles.cancelButton}
        >
          <Text style={styles.cancelText}>{t.common.close}</Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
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

const useStyles = makeStyles((color) => ({
  container: {
    backgroundColor: color.ground,
    borderWidth: size.hairline,
    borderColor: color.line,
    borderRadius: radius.md,
    padding: space.md,
    marginTop: space.sm,
    gap: space.sm,
  },
  toggle: {
    alignSelf: "flex-start",
    paddingHorizontal: space.md,
    paddingVertical: space.sm,
    borderRadius: radius.sm,
    backgroundColor: color.ground,
    borderWidth: size.border,
    borderColor: color.controlBorder,
  },
  toggleSelected: {
    backgroundColor: color.fill,
    borderColor: color.fill,
  },
  toggleText: {
    ...text.label,
    color: color.ink,
  },
  toggleTextSelected: {
    color: color.onFill,
  },
  label: {
    ...text.label,
    color: color.ink,
  },
  input: {
    ...text.body,
    backgroundColor: color.ground,
    borderWidth: size.border,
    borderColor: color.controlBorder,
    borderRadius: radius.md,
    paddingHorizontal: space.md,
    paddingVertical: space.sm,
    color: color.ink,
  },
  actions: {
    flexDirection: "row",
    justifyContent: "flex-end",
    gap: space.sm,
  },
  cancelButton: {
    paddingHorizontal: space.md,
    paddingVertical: space.sm,
    borderRadius: radius.md,
    borderWidth: size.border,
    borderColor: color.controlBorder,
  },
  cancelText: {
    ...text.label,
    color: color.ink,
  },
  saveButton: {
    paddingHorizontal: space.md,
    paddingVertical: space.sm,
    borderRadius: radius.md,
    backgroundColor: color.fill,
  },
  saveButtonDisabled: {
    backgroundColor: color.line,
  },
  saveText: {
    ...text.label,
    color: color.onFill,
  },
}));
