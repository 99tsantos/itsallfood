import { useState } from "react";
import { Pressable, Text, TextInput, View } from "react-native";

import type { TranslationDictionary } from "../i18n";
import { makeStyles, useTheme } from "../theme/ThemeProvider";
import { fontFamily, radius, size } from "../theme/tokens";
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

const useStyles = makeStyles((color) => ({
  container: {
    backgroundColor: color.ground,
    borderWidth: 1,
    borderColor: color.line,
    borderRadius: 10,
    padding: 12,
    marginTop: 8,
    gap: 10,
  },
  toggleRow: {
    flexDirection: "row",
    gap: 8,
  },
  toggle: {
    flex: 1,
    paddingVertical: 8,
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
    fontSize: 13,
    fontFamily: fontFamily.bold,
    color: color.ink,
  },
  toggleTextSelected: {
    color: color.onFill,
  },
  input: {
    backgroundColor: color.ground,
    borderWidth: size.border,
    borderColor: color.controlBorder,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 16,
    color: color.ink,
    fontFamily: fontFamily.regular,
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
    borderWidth: size.border,
    borderColor: color.controlBorder,
  },
  cancelText: {
    fontSize: 13,
    fontFamily: fontFamily.semibold,
    color: color.ink,
  },
  saveButton: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: color.fill,
  },
  saveButtonDisabled: {
    backgroundColor: color.line,
  },
  saveText: {
    fontSize: 13,
    fontFamily: fontFamily.bold,
    color: color.onFill,
  },
}));
