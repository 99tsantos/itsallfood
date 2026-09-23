import {
  Animated,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

import { type TranslationDictionary } from "../i18n";
import { colors } from "../theme/colors";

export type IngredientFormState = {
  name: string;
  unit: string;
  category: string;
  price: string;
  supermarket: string;
};

type IngredientModalProps = {
  visible: boolean;
  mode: "create" | "edit" | "details";
  form: IngredientFormState;
  onChangeField: (field: keyof IngredientFormState, value: string) => void;
  onClose: () => void;
  onSubmit: () => void;
  submitting?: boolean;
  t: TranslationDictionary;
  sheetTranslateY?: Animated.Value;
};

export default function IngredientModal({
  visible,
  mode,
  form,
  onChangeField,
  onClose,
  onSubmit,
  submitting = false,
  t,
  sheetTranslateY = new Animated.Value(360),
}: IngredientModalProps) {
  const isReadOnly = mode === "details";

  const title =
    mode === "details"
      ? t.common.ingredientDetails
      : mode === "edit"
        ? t.common.editIngredient
        : t.common.addIngredient;

  const submitLabel = submitting
    ? t.common.saving
    : mode === "edit"
      ? t.common.saveChanges
      : t.common.submit;

  return (
    <Modal
      animationType="none"
      transparent
      visible={visible}
      onRequestClose={onClose}
    >
      <View style={styles.modalContainer}>
        <Pressable style={styles.modalBackdrop} onPress={onClose} />

        <Animated.View
          style={[
            styles.sheet,
            { transform: [{ translateY: sheetTranslateY }] },
          ]}
        >
          <Pressable onPress={() => undefined}>
            <View style={styles.sheetHandle} />
            <Text style={styles.sheetTitle}>{title}</Text>

            <ScrollView
              contentContainerStyle={styles.form}
              showsVerticalScrollIndicator={false}
            >
              {isReadOnly ? (
                <>
                  <View style={styles.field}>
                    <Text style={styles.label}>{t.common.name}</Text>
                    <Text style={styles.readOnlyValueText}>
                      {form.name || "—"}
                    </Text>
                  </View>

                  <View style={styles.field}>
                    <Text style={styles.label}>{t.common.category}</Text>
                    <Text style={styles.readOnlyValueText}>
                      {form.category || "—"}
                    </Text>
                  </View>

                  <View style={styles.field}>
                    <Text style={styles.label}>{t.common.unit}</Text>
                    <Text style={styles.readOnlyValueText}>
                      {form.unit || "—"}
                    </Text>
                  </View>

                  <View style={styles.field}>
                    <Text style={styles.label}>{t.common.price}</Text>
                    <Text style={styles.readOnlyValueText}>
                      {form.price ? `€${form.price}` : "—"}
                    </Text>
                  </View>

                  <View style={styles.field}>
                    <Text style={styles.label}>{t.common.supermarket}</Text>
                    <Text style={styles.readOnlyValueText}>
                      {form.supermarket || "—"}
                    </Text>
                  </View>
                </>
              ) : (
                <>
                  <View style={styles.field}>
                    <Text style={styles.label}>{t.common.name}</Text>
                    <TextInput
                      value={form.name}
                      onChangeText={(value) => onChangeField("name", value)}
                      placeholder={t.common.examples.tomato}
                      placeholderTextColor={colors.darkNavyPlaceholder}
                      style={styles.input}
                    />
                  </View>

                  <View style={styles.field}>
                    <Text style={styles.label}>{t.common.category}</Text>
                    <TextInput
                      value={form.category}
                      onChangeText={(value) => onChangeField("category", value)}
                      placeholder={t.common.examples.produce}
                      placeholderTextColor={colors.darkNavyPlaceholder}
                      style={styles.input}
                    />
                  </View>

                  <View style={styles.field}>
                    <Text style={styles.label}>{t.common.unit}</Text>
                    <TextInput
                      value={form.unit}
                      onChangeText={(value) => onChangeField("unit", value)}
                      placeholder={t.common.examples.unit}
                      placeholderTextColor={colors.darkNavyPlaceholder}
                      style={styles.input}
                    />
                  </View>

                  <View style={styles.field}>
                    <Text style={styles.label}>{t.common.price}</Text>
                    <TextInput
                      value={form.price}
                      onChangeText={(value) => onChangeField("price", value)}
                      placeholder={t.common.examples.price}
                      placeholderTextColor={colors.darkNavyPlaceholder}
                      keyboardType="decimal-pad"
                      style={styles.input}
                    />
                  </View>

                  <View style={styles.field}>
                    <Text style={styles.label}>{t.common.supermarket}</Text>
                    <TextInput
                      value={form.supermarket}
                      onChangeText={(value) =>
                        onChangeField("supermarket", value)
                      }
                      placeholder={t.common.examples.supermarket}
                      placeholderTextColor={colors.darkNavyPlaceholder}
                      style={styles.input}
                    />
                  </View>
                </>
              )}
            </ScrollView>

            {isReadOnly ? (
              <Pressable style={styles.submitButton} onPress={onClose}>
                <Text style={styles.submitButtonText}>{t.common.close}</Text>
              </Pressable>
            ) : (
              <Pressable
                style={[
                  styles.submitButton,
                  submitting && styles.submitButtonDisabled,
                ]}
                onPress={onSubmit}
                disabled={submitting}
              >
                <Text style={styles.submitButtonText}>{submitLabel}</Text>
              </Pressable>
            )}
          </Pressable>
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  modalContainer: {
    flex: 1,
    justifyContent: "flex-end",
  },
  modalBackdrop: {
    position: "absolute",
    top: 0,
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: colors.blackSoft,
  },
  sheet: {
    backgroundColor: colors.offWhite,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 28,
    maxHeight: "85%",
  },
  sheetHandle: {
    width: 48,
    height: 5,
    borderRadius: 99,
    backgroundColor: colors.dividerGray,
    alignSelf: "center",
    marginBottom: 12,
  },
  sheetTitle: {
    fontSize: 24,
    fontWeight: "700",
    color: colors.darkNavy,
    marginBottom: 16,
  },
  form: {
    paddingBottom: 12,
  },
  field: {
    marginBottom: 14,
  },
  label: {
    fontSize: 14,
    fontWeight: "600",
    color: colors.darkNavy,
    marginBottom: 8,
  },
  readOnlyValueText: {
    fontSize: 16,
    lineHeight: 22,
    color: colors.darkNavy,
    paddingVertical: 4,
  },
  input: {
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.dividerGray,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 12,
    fontSize: 15,
    color: colors.darkNavy,
  },
  submitButton: {
    backgroundColor: colors.vividOrange,
    borderRadius: 14,
    paddingVertical: 14,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 8,
  },
  submitButtonDisabled: {
    opacity: 0.7,
  },
  submitButtonText: {
    color: colors.white,
    fontSize: 16,
    fontWeight: "700",
  },
});
