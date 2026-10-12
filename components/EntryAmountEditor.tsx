import { useState } from "react";
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";

import type { TranslationDictionary } from "../i18n";
import { colors } from "../theme/colors";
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
  const canSave = saving
    ? false
    : !tracked
      ? true
      : quantityValid && (unit === null || quantityValid);

  const handleSave = () => {
    if (!canSave) return;
    if (!tracked) {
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
            style={[
              styles.toggleText,
              !tracked && styles.toggleTextSelected,
            ]}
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
            placeholderTextColor={colors.darkNavyPlaceholder}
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
        placeholderTextColor={colors.darkNavyPlaceholder}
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
  toggleRow: {
    flexDirection: "row",
    gap: 8,
  },
  toggle: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: colors.offWhite,
    borderWidth: 1,
    borderColor: colors.dividerGray,
    alignItems: "center",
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
