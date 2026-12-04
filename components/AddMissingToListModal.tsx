import { useEffect, useState } from "react";
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";

import type { RecipeIngredient } from "../apis/recipes";
import type { TranslationDictionary } from "../i18n";
import { formatEntryQuantity } from "../lib/units";
import { color, fontFamily, size, text } from "../theme/tokens";
import EntryAmountEditor, { type EntryAmount } from "./EntryAmountEditor";

export type MissingListAmount = {
  ingredientId: string;
  quantity: number | null;
  unit: string | null;
  note: string | null;
};

type AddMissingToListModalProps = {
  visible: boolean;
  t: TranslationDictionary;
  items: RecipeIngredient[];
  saving?: boolean;
  onClose: () => void;
  onConfirm: (amounts: MissingListAmount[]) => void;
};

export default function AddMissingToListModal({
  visible,
  t,
  items,
  saving = false,
  onClose,
  onConfirm,
}: AddMissingToListModalProps) {
  const [amounts, setAmounts] = useState<Record<string, EntryAmount>>({});
  const [expandedId, setExpandedId] = useState<string | null>(null);

  // Seed the editable amounts from the recipe rows every time the modal opens.
  useEffect(() => {
    console.log(
      "[AddMissingToListModal] Effect ran, items.length:",
      items.length,
    );
    if (!visible) return;
    const next: Record<string, EntryAmount> = {};
    for (const ri of items) {
      next[ri.id] = {
        quantity: ri.quantity ?? null,
        unit: ri.unit ?? null,
        note: ri.note ?? null,
      };
    }
    setAmounts(next);
    setExpandedId(null);
    // Re-seed on open and whenever the candidate set shrinks (e.g. after a
    // partial failure + refetch), so a retry can't re-post what already landed.
  }, [visible, items]);

  const handleConfirm = () => {
    onConfirm(
      items.map((ri) => {
        const amount = amounts[ri.id] ?? {
          quantity: ri.quantity ?? null,
          unit: ri.unit ?? null,
          note: ri.note ?? null,
        };
        return {
          ingredientId: ri.ingredientId,
          quantity: amount.quantity,
          unit: amount.unit,
          note: amount.note,
        };
      }),
    );
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <View style={styles.container}>
        <Pressable style={styles.backdrop} onPress={onClose} />

        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : "height"}
          keyboardVerticalOffset={20}
          style={styles.sheetWrapper}
        >
          <View style={styles.sheet}>
            <Text style={styles.title}>{t.recipes.reviewMissingTitle}</Text>

            <ScrollView
              contentContainerStyle={styles.list}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
            >
              {items.map((ri) => {
                const amount = amounts[ri.id];
                const quantity = amount?.quantity ?? null;
                const unit = amount?.unit ?? null;
                const quantityText = formatEntryQuantity(quantity, unit, {
                  qb: t.units.qb,
                  times: t.units.times,
                });
                const expanded = expandedId === ri.id;

                return (
                  <View key={ri.id} style={styles.row}>
                    <Text style={styles.rowName}>
                      {ri.ingredient?.name ?? t.common.ingredientFallback}
                    </Text>

                    <Pressable
                      onPress={() => setExpandedId(expanded ? null : ri.id)}
                      style={styles.editToggle}
                    >
                      <Text style={styles.editToggleText}>
                        {quantityText}
                        {" · "}
                        {expanded ? "−" : "+"}
                      </Text>
                    </Pressable>

                    {expanded ? (
                      <EntryAmountEditor
                        t={t}
                        initial={
                          amount ?? {
                            quantity: ri.quantity ?? null,
                            unit: ri.unit ?? null,
                            note: ri.note ?? null,
                          }
                        }
                        onSave={(next) => {
                          setAmounts((current) => ({
                            ...current,
                            [ri.id]: next,
                          }));
                          setExpandedId(null);
                        }}
                        onCancel={() => setExpandedId(null)}
                      />
                    ) : null}
                  </View>
                );
              })}
            </ScrollView>

            <View style={styles.actions}>
              <Pressable onPress={onClose} style={styles.cancelButton}>
                <Text style={styles.cancelText}>{t.common.close}</Text>
              </Pressable>
              <Pressable
                onPress={handleConfirm}
                disabled={saving}
                style={[
                  styles.confirmButton,
                  saving && styles.confirmButtonDisabled,
                ]}
              >
                <Text style={styles.confirmText}>
                  {saving
                    ? t.common.saving
                    : t.recipes.addToListCount.replace(
                        "{count}",
                        String(items.length),
                      )}
                </Text>
              </Pressable>
            </View>
          </View>
        </KeyboardAvoidingView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: "flex-end",
  },
  backdrop: {
    position: "absolute",
    top: 0,
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: color.scrim,
  },
  sheetWrapper: {
    maxHeight: "85%",
  },
  sheet: {
    backgroundColor: color.ground,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 28,
  },
  title: {
    ...text.heading,
    color: color.ink,
    marginBottom: 16,
  },
  list: {
    gap: 8,
    paddingBottom: 12,
  },
  row: {
    backgroundColor: color.ground,
    borderWidth: 1,
    borderColor: color.line,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  rowName: {
    fontSize: 15,
    fontFamily: fontFamily.semibold,
    color: color.ink,
  },
  editToggle: {
    alignSelf: "flex-start",
    paddingVertical: 4,
  },
  editToggleText: {
    fontSize: 13,
    fontFamily: fontFamily.semibold,
    color: color.ink,
  },
  actions: {
    flexDirection: "row",
    justifyContent: "flex-end",
    gap: 8,
    marginTop: 8,
  },
  cancelButton: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: size.border,
    borderColor: color.controlBorder,
  },
  cancelText: {
    fontSize: 14,
    fontFamily: fontFamily.semibold,
    color: color.ink,
  },
  confirmButton: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 10,
    backgroundColor: color.accent,
  },
  confirmButtonDisabled: {
    backgroundColor: color.line,
  },
  confirmText: {
    fontSize: 14,
    fontFamily: fontFamily.bold,
    color: color.onAccent,
  },
});
