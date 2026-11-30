import { useState } from "react";
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";

import type { PriceCurrency } from "../apis/ingredients";
import type { TranslationDictionary } from "../i18n";
import { currencyExponent, majorFromMinor } from "../lib/money";
import { parsePriceInput } from "../lib/parsePrice";
import { colors } from "../theme/colors";
import SupermarketCombobox from "./SupermarketCombobox";
import UnitPicker from "./UnitPicker";

// Editable prefill text: the currency's fixed decimals and the app locale's
// separator ("1,10" in pt, not "1.1"), no grouping, so parsePriceInput reads
// it straight back.
const formatPriceInput = (
  priceMinor: number,
  currency: string,
  locale: string,
): string => {
  const digits = currencyExponent(currency);
  return new Intl.NumberFormat(locale, {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
    useGrouping: false,
  }).format(majorFromMinor(priceMinor, currency));
};

export type PriceCaptureInput = {
  supermarketId: string;
  priceMinor: number;
  currency: PriceCurrency;
  packQty: number | null;
  packUnit: string | null;
  brand: string | null;
};

type PriceCaptureInitial = {
  supermarketId?: string | null;
  supermarketName?: string | null;
  priceMinor?: number | null;
  packQty?: number | null;
  packUnit?: string | null;
  brand?: string | null;
};

type PriceCaptureEditorProps = {
  t: TranslationDictionary;
  currency: PriceCurrency;
  initial?: PriceCaptureInitial;
  /** True when the host has no fixed store (details modal / list without one). */
  showStorePicker?: boolean;
  saving?: boolean;
  onSave: (input: PriceCaptureInput) => void;
  /** Omitted in the details modal, where the modal's own Close button is used. */
  onCancel?: () => void;
};

// One capture form shared by the shopping-list row and the ingredient details
// modal. Prices are parsed into minor units in exactly one place
// (lib/parsePrice.ts); the backend validates again and dedupes identical
// same-day observations.
export default function PriceCaptureEditor({
  t,
  currency,
  initial,
  showStorePicker = false,
  saving = false,
  onSave,
  onCancel,
}: PriceCaptureEditorProps) {
  const [priceText, setPriceText] = useState(
    initial?.priceMinor != null
      ? formatPriceInput(initial.priceMinor, currency, t.locale)
      : "",
  );
  const [packQtyText, setPackQtyText] = useState(
    initial?.packQty != null ? String(initial.packQty) : "",
  );
  const [packUnit, setPackUnit] = useState<string | null>(
    initial?.packUnit ?? null,
  );
  const [brand, setBrand] = useState(initial?.brand ?? "");
  const [supermarketId, setSupermarketId] = useState<string | null>(
    initial?.supermarketId ?? null,
  );
  const [supermarketName, setSupermarketName] = useState(
    initial?.supermarketName ?? "",
  );

  const priceMinor = parsePriceInput(priceText, currency);
  const priceInvalid = priceText.trim().length > 0 && priceMinor === null;

  const parsedPackQty = packQtyText.trim()
    ? Number(packQtyText.trim().replace(",", "."))
    : null;
  const packQtyValid =
    parsedPackQty === null ||
    (Number.isFinite(parsedPackQty) && parsedPackQty > 0);
  // Same both-or-neither rule as the backend: a unit needs a quantity.
  const packUnitValid = !(packUnit != null && parsedPackQty === null);

  const canSave =
    !saving &&
    priceMinor !== null &&
    supermarketId !== null &&
    packQtyValid &&
    packUnitValid;

  const handleSave = () => {
    if (!canSave || priceMinor === null || supermarketId === null) return;

    onSave({
      supermarketId,
      priceMinor,
      currency,
      packQty: parsedPackQty,
      packUnit: parsedPackQty === null ? null : packUnit,
      brand: brand.trim() || null,
    });
  };

  return (
    <View style={styles.container}>
      {showStorePicker ? (
        <SupermarketCombobox
          value={supermarketName}
          onChangeText={setSupermarketName}
          selectedId={supermarketId}
          onSelect={(supermarket) => {
            if (!supermarket) {
              // Draft typing clears the selection; keep the typed text.
              setSupermarketId(null);
              return;
            }
            setSupermarketId(supermarket.id);
            setSupermarketName(supermarket.name);
          }}
          placeholder={t.shoppingList.storeChipPlaceholder}
          createLabel={(name) =>
            t.shoppingList.createWithName.replace("{name}", name)
          }
        />
      ) : supermarketName ? (
        <Text style={styles.storeText}>
          {t.common.supermarket}: {supermarketName}
        </Text>
      ) : null}

      <TextInput
        value={priceText}
        onChangeText={setPriceText}
        placeholder={t.common.examples.price}
        placeholderTextColor={colors.darkNavyPlaceholder}
        keyboardType="decimal-pad"
        style={[styles.input, priceInvalid && styles.inputError]}
      />
      {priceInvalid ? (
        <Text style={styles.errorText}>{t.common.errors.invalidPrice}</Text>
      ) : null}

      <TextInput
        value={packQtyText}
        onChangeText={setPackQtyText}
        placeholder={t.common.examples.packSize}
        placeholderTextColor={colors.darkNavyPlaceholder}
        keyboardType="decimal-pad"
        style={[styles.input, !packQtyValid && styles.inputError]}
      />
      {packQtyValid && parsedPackQty !== null ? (
        <UnitPicker value={packUnit} onSelect={setPackUnit} t={t} />
      ) : null}

      <TextInput
        value={brand}
        onChangeText={setBrand}
        placeholder={t.common.examples.brand}
        placeholderTextColor={colors.darkNavyPlaceholder}
        style={styles.input}
      />

      <View style={styles.actions}>
        {onCancel ? (
          <Pressable onPress={onCancel} style={styles.cancelButton}>
            <Text style={styles.cancelText}>{t.common.cancel}</Text>
          </Pressable>
        ) : null}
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
  storeText: {
    fontSize: 13,
    fontWeight: "600",
    color: colors.mutedGray,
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
  inputError: {
    borderColor: colors.errorRed,
  },
  errorText: {
    color: colors.errorRed,
    fontSize: 13,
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
