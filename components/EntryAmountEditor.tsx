import { useState } from "react";
import { Pressable, Text, TextInput, View } from "react-native";

import type { TranslationDictionary } from "../i18n";
import { makeStyles, useTheme } from "../theme/ThemeProvider";
import { radius, size, space, text } from "../theme/tokens";
import UnitPicker from "./UnitPicker";

export type EntryAmount = {
  quantity: number | null;
  unit: string | null;
  note: string | null;
};

type EntryAmountEditorProps = {
  t: TranslationDictionary;
  initial: EntryAmount;
  saving?: boolean;
  onSave: (amount: EntryAmount) => void;
  onCancel: () => void;
};

export default function EntryAmountEditor({
  t,
  initial,
  saving = false,
  onSave,
  onCancel,
}: EntryAmountEditorProps) {
  const styles = useStyles();
  const { color } = useTheme();
  const [tracked, setTracked] = useState(initial.quantity != null);
  const [quantityText, setQuantityText] = useState(
    initial.quantity != null ? String(initial.quantity) : "",
  );
  const [unit, setUnit] = useState<string | null>(initial.unit ?? null);
  const [note, setNote] = useState(initial.note ?? "");

  const parsedQuantity = quantityText.trim()
    ? Number(quantityText.trim().replace(",", "."))
    : null;
  const quantityValid =
    parsedQuantity !== null &&
    Number.isFinite(parsedQuantity) &&
    parsedQuantity > 0;
  // The quantity is optional: clearing it saves the row with no amount.
  const clearsAmount = !tracked || parsedQuantity === null;
  const canSave = saving ? false : clearsAmount || quantityValid;

  const handleSave = () => {
    if (!canSave) return;
    if (clearsAmount) {
      onSave({ quantity: null, unit: null, note: note.trim() || null });
      return;
    }
    onSave({
      quantity: parsedQuantity,
      unit,
      note: note.trim() || null,
    });
  };

  return (
    <View style={styles.container}>
      <View style={styles.toggleRow}>
        <Pressable
          accessibilityRole="radio"
          accessibilityState={{ checked: !tracked }}
          onPress={() => setTracked(false)}
          style={[styles.toggle, !tracked && styles.toggleSelected]}
        >
          <Text
            style={[styles.toggleText, !tracked && styles.toggleTextSelected]}
          >
            {t.units.untracked}
          </Text>
        </Pressable>
        <Pressable
          accessibilityRole="radio"
          accessibilityState={{ checked: tracked }}
          onPress={() => setTracked(true)}
          style={[styles.toggle, tracked && styles.toggleSelected]}
        >
          <Text
            style={[styles.toggleText, tracked && styles.toggleTextSelected]}
          >
            {t.units.tracked}
          </Text>
        </Pressable>
      </View>

      {tracked ? (
        <>
          <TextInput
            value={quantityText}
            onChangeText={setQuantityText}
            placeholder={t.units.quantityOptional}
            placeholderTextColor={color.inkPlaceholder}
            keyboardType="decimal-pad"
            style={styles.input}
          />
          <UnitPicker value={unit} onSelect={setUnit} t={t} />
        </>
      ) : null}

      <TextInput
        value={note}
        onChangeText={setNote}
        placeholder={t.units.notePlaceholder}
        placeholderTextColor={color.inkPlaceholder}
        style={styles.input}
      />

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
  toggleRow: {
    flexDirection: "row",
    gap: space.sm,
  },
  toggle: {
    flex: 1,
    paddingVertical: space.sm,
    borderRadius: radius.sm,
    backgroundColor: color.ground,
    borderWidth: size.border,
    borderColor: color.controlBorder,
    alignItems: "center",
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
