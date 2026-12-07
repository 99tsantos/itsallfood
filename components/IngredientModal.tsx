// PRICE_HIDDEN: only used by the hidden price form state.
// import { useState } from "react";

import { MaterialCommunityIcons } from "@expo/vector-icons";
import {
  Animated,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from "react-native";
// PRICE_HIDDEN: price/supermarket UI is temporarily ignored; helper is unused for now.
// import { parsePriceInput } from "../lib/parsePrice";
import type { PriceCurrency } from "../apis/ingredients";
import type { ProductStockActions } from "../hooks/useProductStockActions";
import { useSheetSlideIn } from "../hooks/useSheetSlideIn";
import type { TranslationDictionary } from "../i18n";
import { makeStyles, useTheme } from "../theme/ThemeProvider";
import { radius, size, space, text } from "../theme/tokens";
import CategoryCombobox from "./CategoryCombobox";
import PriceCaptureEditor, {
  type PriceCaptureInput,
} from "./PriceCaptureEditor";
import ProductStockButtons from "./ProductStockButtons";
// PRICE_HIDDEN: only used by the hidden price inputs.
// import FormInput from "./FormInput";

export type IngredientPriceFormEntry = {
  supermarket: string;
  price: string;
};

export type IngredientFormState = {
  name: string;
  category: string;
  categoryId: string;
  price: string;
  supermarket: string;
  prices: IngredientPriceFormEntry[];
};

export const getIngredientPriceEntriesFromForm = (
  form: IngredientFormState,
): IngredientPriceFormEntry[] => {
  const entries = new Map<string, IngredientPriceFormEntry>();

  for (const entry of form.prices) {
    const supermarket = entry.supermarket.trim();
    const price = entry.price.trim();
    if (!supermarket || !price) {
      continue;
    }

    entries.set(supermarket.toLowerCase(), {
      supermarket,
      price,
    });
  }

  const draftSupermarket = form.supermarket.trim();
  const draftPrice = form.price.trim();
  if (draftSupermarket && draftPrice) {
    entries.set(draftSupermarket.toLowerCase(), {
      supermarket: draftSupermarket,
      price: draftPrice,
    });
  }

  return [...entries.values()].map((entry) => ({
    supermarket: entry.supermarket,
    price: entry.price,
  }));
};

type IngredientModalProps = {
  visible: boolean;
  mode: "create" | "edit" | "details";
  form: IngredientFormState;
  onChangeField: (
    field: keyof IngredientFormState,
    value: string | IngredientPriceFormEntry[],
  ) => void;
  onClose: () => void;
  onSubmit: () => void;
  submitting?: boolean;
  t: TranslationDictionary;
  /** Details mode only: inline price capture (shared client logPrice call). */
  priceCapture?: {
    currency: PriceCurrency;
    saving?: boolean;
    onSave: (input: PriceCaptureInput) => void;
  };
  /** Details mode only: navigates to the full ingredient history page. */
  onOpenFullPage?: () => void;
  /** Details mode only: switches the sheet to edit mode. */
  onEdit?: () => void;
  /** Details mode only: "Add to list" / "Add to pantry". */
  stockActions?: ProductStockActions;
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
  priceCapture,
  onOpenFullPage,
  onEdit,
  stockActions,
}: IngredientModalProps) {
  const styles = useStyles();
  const { color } = useTheme();
  const slideIn = useSheetSlideIn(visible);
  // PRICE_HIDDEN: price validation state unused while the price UI is hidden.
  // const [priceErrorMessage, setPriceErrorMessage] = useState<string | null>(
  //   null,
  // );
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

  // PRICE_HIDDEN: draft price entries are not rendered while the UI is hidden.
  // const priceEntries = form.prices.length
  //   ? form.prices
  //   : form.supermarket && form.price
  //     ? [{ supermarket: form.supermarket, price: form.price }]
  //     : [];

  // PRICE_HIDDEN: add/remove price entry handlers unused while the UI is hidden.
  // const handleAddPriceEntry = () => {
  //   const supermarket = form.supermarket.trim();
  //   const price = form.price.trim();
  //
  //   if (!supermarket || !price) {
  //     return;
  //   }
  //
  //   const numericPrice = parsePriceInput(price);
  //   if (numericPrice === null) {
  //     setPriceErrorMessage(t.common.errors.invalidPrice);
  //     return;
  //   }
  //
  //   setPriceErrorMessage(null);
  //
  //   const nextEntries = [...form.prices];
  //   const existingIndex = nextEntries.findIndex(
  //     (entry) => entry.supermarket.toLowerCase() === supermarket.toLowerCase(),
  //   );
  //
  //   if (existingIndex >= 0) {
  //     nextEntries[existingIndex] = { supermarket, price };
  //   } else {
  //     nextEntries.push({ supermarket, price });
  //   }
  //
  //   onChangeField("prices", nextEntries);
  //   onChangeField("supermarket", "");
  //   onChangeField("price", "");
  // };
  //
  // const handleRemovePriceEntry = (supermarket: string) => {
  //   const nextEntries = form.prices.filter(
  //     (entry) => entry.supermarket.toLowerCase() !== supermarket.toLowerCase(),
  //   );
  //   onChangeField("prices", nextEntries);
  // };

  const handleSubmitPress = () => {
    if (isReadOnly || submitting) return;
    // PRICE_HIDDEN: draft price validation is skipped while the UI is hidden.
    // const draftSupermarket = form.supermarket.trim();
    // const draftPrice = form.price.trim();
    // if (draftSupermarket || draftPrice) {
    //   if (!draftSupermarket || !draftPrice) {
    //     onSubmit();
    //     return;
    //   }
    //   if (parsePriceInput(draftPrice) === null) {
    //     setPriceErrorMessage(t.common.errors.invalidPrice);
    //     return;
    //   }
    // }
    // setPriceErrorMessage(null);
    onSubmit();
  };

  return (
    <Modal
      animationType="none"
      transparent
      visible={visible}
      onRequestClose={onClose}
    >
      <View style={styles.modalContainer}>
        <Pressable
          accessible={false}
          importantForAccessibility="no"
          style={styles.modalBackdrop}
          onPress={onClose}
        />

        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : "height"}
          keyboardVerticalOffset={20}
          style={styles.sheetWrapper}
        >
          <Animated.View style={[styles.sheet, slideIn]}>
            <View style={styles.sheetHandle} />
            <Text style={styles.sheetTitle}>{title}</Text>

            <ScrollView
              contentContainerStyle={styles.form}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
            >
              {isReadOnly ? (
                <>
                  {stockActions ? (
                    <ProductStockButtons actions={stockActions} t={t} />
                  ) : null}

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

                  {onOpenFullPage ? (
                    <Pressable
                      accessibilityRole="button"
                      onPress={onOpenFullPage}
                      style={styles.fullPageLink}
                    >
                      <Text style={styles.fullPageLinkText}>
                        {t.ingredientHistory.openFullPage}
                      </Text>
                      <MaterialCommunityIcons
                        name="open-in-new"
                        size={16}
                        color={color.ink}
                      />
                    </Pressable>
                  ) : null}

                  {priceCapture ? (
                    <View style={styles.field}>
                      <Text style={styles.label}>
                        {t.shoppingList.logPrice}
                      </Text>
                      <PriceCaptureEditor
                        t={t}
                        currency={priceCapture.currency}
                        saving={priceCapture.saving}
                        showStorePicker
                        onSave={priceCapture.onSave}
                      />
                    </View>
                  ) : null}

                  {/* PRICE_HIDDEN: price/supermarket details hidden for now.
                  <View style={styles.field}>
                    <Text style={styles.label}>{t.common.price}</Text>
                    {priceEntries.length > 0 ? (
                      priceEntries.map((entry) => (
                        <Text
                          key={`${entry.supermarket}-${entry.price}`}
                          style={styles.readOnlyValueText}
                        >
                          {entry.supermarket
                            ? `${entry.supermarket}: €${entry.price}`
                            : `€${entry.price}`}
                        </Text>
                      ))
                    ) : (
                      <Text style={styles.readOnlyValueText}>—</Text>
                    )}
                  </View>
                  */}
                </>
              ) : (
                <>
                  <View style={styles.field}>
                    <Text style={styles.label}>{t.common.name}</Text>
                    <TextInput
                      value={form.name}
                      onChangeText={(value) => onChangeField("name", value)}
                      placeholder={t.common.examples.tomato}
                      placeholderTextColor={color.inkPlaceholder}
                      style={styles.input}
                    />
                  </View>

                  <View style={styles.field}>
                    <Text style={styles.label}>{t.common.category}</Text>
                    <CategoryCombobox
                      type="INGREDIENT"
                      value={form.category}
                      onChangeText={(value) => onChangeField("category", value)}
                      selectedId={form.categoryId || null}
                      onSelect={(category) => {
                        onChangeField("category", category?.name ?? "");
                        onChangeField("categoryId", category?.id ?? "");
                      }}
                      placeholder={t.common.examples.produce}
                      createLabel={(name) =>
                        `+ ${t.common.createIngredient} '${name}'`
                      }
                    />
                  </View>

                  {/* PRICE_HIDDEN: price/supermarket inputs hidden for now.
                  <View style={styles.field}>
                    <Text style={styles.label}>{t.common.price}</Text>
                    <View style={styles.priceList}>
                      {form.prices.length === 0 ? (
                        <Text style={styles.emptyPriceText}>
                          {t.common.noStorePrices}
                        </Text>
                      ) : (
                        form.prices.map((entry) => (
                          <View
                            key={`${entry.supermarket}-${entry.price}`}
                            style={styles.priceEntryRow}
                          >
                            <Text style={styles.priceEntryText}>
                              {entry.supermarket}: €{entry.price}
                            </Text>
                            <Pressable accessibilityRole="button" accessibilityLabel={t.common.remove}
                              onPress={() =>
                                handleRemovePriceEntry(entry.supermarket)
                              }
                              hitSlop={10}
                              style={styles.removePriceButton}
                            >
                              <Text style={styles.removePriceButtonText}>
                                ×
                              </Text>
                            </Pressable>
                          </View>
                        ))
                      )}
                    </View>

                    <View style={styles.inlinePriceInputs}>
                      <View style={styles.inlineInput}>
                        <FormInput
                          value={form.supermarket}
                          onChangeText={(value) =>
                            onChangeField("supermarket", value)
                          }
                          placeholder={t.common.examples.supermarket}
                        />
                      </View>
                      <View style={styles.inlineInputShort}>
                        <FormInput
                          value={form.price}
                          onChangeText={(value) => {
                            onChangeField("price", value);
                            if (priceErrorMessage) setPriceErrorMessage(null);
                          }}
                          placeholder={t.common.examples.price}
                          keyboardType="decimal-pad"
                          errorMessage={priceErrorMessage}
                        />
                      </View>
                    </View>

                    <Pressable
                      style={styles.addPriceButton}
                      onPress={handleAddPriceEntry}
                    >
                      <Text style={styles.addPriceButtonText}>{t.common.addPrice}</Text>
                    </Pressable>
                  </View>
                  */}
                </>
              )}
            </ScrollView>

            {isReadOnly ? (
              // The sheet's main action is "Add to list" (above), so the
              // footer buttons are secondary.
              <View style={styles.footerRow}>
                {onEdit ? (
                  <Pressable
                    style={styles.secondaryButton}
                    onPress={onEdit}
                    accessibilityRole="button"
                  >
                    <MaterialCommunityIcons
                      name="pencil"
                      size={18}
                      color={color.ink}
                    />
                    <Text style={styles.secondaryButtonText}>
                      {t.common.edit}
                    </Text>
                  </Pressable>
                ) : null}
                <Pressable
                  style={styles.secondaryButton}
                  onPress={onClose}
                  accessibilityRole="button"
                >
                  <Text style={styles.secondaryButtonText}>
                    {t.common.close}
                  </Text>
                </Pressable>
              </View>
            ) : (
              <Pressable
                accessibilityRole="button"
                style={[
                  styles.submitButton,
                  submitting && styles.submitButtonDisabled,
                ]}
                onPress={handleSubmitPress}
                disabled={submitting}
              >
                <Text style={styles.submitButtonText}>{submitLabel}</Text>
              </Pressable>
            )}
          </Animated.View>
        </KeyboardAvoidingView>
      </View>
    </Modal>
  );
}

const useStyles = makeStyles((color) => ({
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
    backgroundColor: color.scrim,
  },
  sheetWrapper: {
    maxHeight: "85%",
  },
  sheet: {
    backgroundColor: color.ground,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: space.lg,
    paddingTop: space.md,
    paddingBottom: space.xxl,
  },
  sheetHandle: {
    width: 48,
    height: 5,
    borderRadius: radius.pill,
    backgroundColor: color.line,
    alignSelf: "center",
    marginBottom: space.md,
  },
  sheetTitle: {
    ...text.heading,
    color: color.ink,
    marginBottom: space.lg,
  },
  form: {
    paddingBottom: space.md,
  },
  field: {
    marginBottom: space.md,
  },
  label: {
    ...text.label,
    color: color.ink,
    marginBottom: space.sm,
  },
  readOnlyValueText: {
    ...text.body,
    color: color.ink,
    paddingVertical: space.xs,
  },
  fullPageLink: {
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    gap: space.sm,
    paddingVertical: space.sm,
    marginBottom: space.md,
  },
  fullPageLinkText: {
    ...text.label,
    color: color.ink,
  },
  priceList: {
    borderWidth: size.hairline,
    borderColor: color.line,
    borderRadius: radius.md,
    backgroundColor: color.ground,
    paddingVertical: space.sm,
    paddingHorizontal: space.sm,
    marginBottom: space.sm,
  },
  emptyPriceText: {
    ...text.caption,
    color: color.inkMuted,
  },
  priceEntryRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: space.sm,
    borderBottomWidth: size.hairline,
    borderBottomColor: color.ground,
  },
  priceEntryText: {
    ...text.label,
    color: color.ink,
  },
  removePriceButton: {
    width: 24,
    height: 24,
    borderRadius: radius.md,
    backgroundColor: color.tint,
    alignItems: "center",
    justifyContent: "center",
  },
  removePriceButtonText: {
    ...text.heading,
    color: color.ink,
  },
  inlinePriceInputs: {
    flexDirection: "row",
    gap: space.sm,
    marginBottom: space.sm,
  },
  inlineInput: {
    flex: 1,
  },
  inlineInputShort: {
    width: 90,
  },
  addPriceButton: {
    alignSelf: "flex-start",
    backgroundColor: color.fill,
    borderRadius: radius.pill,
    paddingHorizontal: space.md,
    paddingVertical: space.sm,
  },
  addPriceButtonText: {
    ...text.label,
    color: color.onFill,
  },
  input: {
    ...text.body,
    backgroundColor: color.ground,
    borderWidth: size.border,
    borderColor: color.controlBorder,
    borderRadius: radius.md,
    paddingHorizontal: space.md,
    paddingVertical: space.md,
    color: color.ink,
  },
  submitButton: {
    backgroundColor: color.accent,
    borderRadius: radius.md,
    paddingVertical: space.md,
    alignItems: "center",
    justifyContent: "center",
    marginTop: space.sm,
  },
  footerRow: {
    flexDirection: "row",
    gap: space.sm,
    marginTop: space.sm,
  },
  secondaryButton: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: space.xs,
    minHeight: size.touch,
    borderRadius: radius.md,
    borderWidth: size.border,
    borderColor: color.controlBorder,
    backgroundColor: color.ground,
  },
  secondaryButtonText: {
    ...text.button,
    color: color.ink,
  },
  submitButtonDisabled: {
    opacity: 0.7,
  },
  submitButtonText: {
    ...text.button,
    color: color.onAccent,
  },
}));
