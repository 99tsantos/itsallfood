import { type ReactNode, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";

import AddIngredientCard from "../components/AddIngredientCard";
import ConfirmDialog from "../components/ConfirmDialog";
import EntryAmountEditor from "../components/EntryAmountEditor";
import ErrorState from "../components/ErrorState";
import FormInput from "../components/FormInput";
import IngredientCard from "../components/IngredientCard";
import InventoryEntryRow from "../components/InventoryEntryRow";
import PriceCaptureEditor from "../components/PriceCaptureEditor";
import StapleEditor from "../components/StapleEditor";
import UnitPicker from "../components/UnitPicker";
import type { LanguageCode, TranslationDictionary } from "../i18n";
import { colors } from "../theme/colors";

// Values measured across app/, screens/ and components/ on 2026-11-29 as
// [value, number of uses]. They show the spread the design tokens have to
// collapse; replace these sections with theme/typography.ts, spacing.ts and
// the radii once those files exist.
const FONT_SIZES_IN_USE: Array<[number, number]> = [
  [9, 1],
  [10, 4],
  [11, 8],
  [12, 24],
  [13, 41],
  [14, 48],
  [15, 27],
  [16, 10],
  [17, 1],
  [18, 3],
  [20, 3],
  [24, 4],
  [26, 1],
  [28, 9],
];

const RADII_IN_USE: Array<[number, number]> = [
  [4, 2],
  [6, 2],
  [8, 8],
  [10, 36],
  [12, 23],
  [14, 3],
  [16, 2],
  [18, 9],
  [20, 2],
  [22, 2],
  [99, 1],
  [999, 16],
];

const PADDING_IN_USE: Array<[number, number]> = [
  [1, 1],
  [2, 2],
  [4, 13],
  [6, 16],
  [8, 36],
  [10, 36],
  [12, 41],
  [14, 18],
  [16, 25],
  [18, 3],
  [20, 11],
  [24, 2],
  [32, 2],
];

const LANGUAGES: LanguageCode[] = ["en", "es", "pt"];

const noop = () => {};

type DesignShowcaseScreenProps = {
  language: LanguageCode;
  onLanguageChange: (language: LanguageCode) => void;
  t: TranslationDictionary;
};

// Dev-only catalogue of the theme values and shared components, rendered with
// sample data so each piece can be looked at on its own (web or device).
// Only presentational components live here: anything that fetches on its own
// (comboboxes, typeahead, modals wired to queries) stays out.
export default function DesignShowcaseScreen({
  language,
  onLanguageChange,
  t,
}: DesignShowcaseScreenProps) {
  const d = t.designShowcase;
  const [name, setName] = useState("");
  const [price, setPrice] = useState("2,4x");
  const [unit, setUnit] = useState<string | null>("g");
  const [dialogOpen, setDialogOpen] = useState(false);

  const uses = (count: number) => d.uses.replace("{count}", String(count));

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
    >
      <Text style={styles.title}>{d.title}</Text>
      <Text style={styles.subtitle}>{d.subtitle}</Text>

      <View style={styles.languageRow}>
        {LANGUAGES.map((code) => {
          const selected = code === language;
          return (
            <Pressable
              key={code}
              onPress={() => onLanguageChange(code)}
              style={[styles.chip, selected && styles.chipSelected]}
            >
              <Text
                style={[styles.chipText, selected && styles.chipTextSelected]}
              >
                {t.settings[code]}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <Section title={d.colors}>
        <View style={styles.swatchGrid}>
          {Object.entries(colors).map(([token, value]) => (
            <View key={token} style={styles.swatchItem}>
              <View style={[styles.swatch, { backgroundColor: value }]} />
              <View style={styles.swatchText}>
                <Text style={styles.tokenName}>{token}</Text>
                <Text style={styles.tokenValue}>{value}</Text>
              </View>
            </View>
          ))}
        </View>
      </Section>

      <Section title={d.fontSizes} note={d.inUseNote}>
        {FONT_SIZES_IN_USE.map(([size, count]) => (
          <View key={size} style={styles.scaleRow}>
            <Text style={styles.scaleValue}>{size}</Text>
            <Text
              style={[styles.typeSample, { fontSize: size }]}
              numberOfLines={1}
            >
              {d.sampleText}
            </Text>
            <Text style={styles.scaleCount}>{uses(count)}</Text>
          </View>
        ))}
      </Section>

      <Section title={d.radii} note={d.inUseNote}>
        <View style={styles.radiusGrid}>
          {RADII_IN_USE.map(([radius, count]) => (
            <View key={radius} style={styles.radiusItem}>
              <View style={[styles.radiusBox, { borderRadius: radius }]} />
              <Text style={styles.scaleValue}>{radius}</Text>
              <Text style={styles.scaleCount}>{uses(count)}</Text>
            </View>
          ))}
        </View>
      </Section>

      <Section title={d.spacing} note={d.inUseNote}>
        {PADDING_IN_USE.map(([space, count]) => (
          <View key={space} style={styles.scaleRow}>
            <Text style={styles.scaleValue}>{space}</Text>
            <View style={styles.spacingTrack}>
              <View style={[styles.spacingBar, { width: space * 4 }]} />
            </View>
            <Text style={styles.scaleCount}>{uses(count)}</Text>
          </View>
        ))}
      </Section>

      <Text style={styles.groupTitle}>{d.components}</Text>

      <Section title={d.ingredientCards}>
        <View style={styles.cardGrid}>
          <IngredientCard
            t={t}
            ingredient={{
              id: "sample-1",
              name: d.sampleIngredient,
              categoryRef: {
                id: "sample-category",
                type: "INGREDIENT",
                name: d.sampleCategory,
              },
            }}
          />
          <IngredientCard
            t={t}
            ingredient={{ id: "sample-2", name: d.sampleIngredientLong }}
          />
          <AddIngredientCard onPress={noop} />
        </View>
      </Section>

      <Section title={d.entryRows}>
        <View style={styles.stack}>
          <InventoryEntryRow
            name={d.sampleIngredient}
            meta={d.sampleMeta}
            onRemove={noop}
          />
          <InventoryEntryRow
            name={d.sampleIngredientLong}
            meta={d.sampleMeta}
            onRemove={noop}
            checked
          />
        </View>
      </Section>

      <Section title={d.formInputs}>
        <View style={styles.formStack}>
          <FormInput
            label={t.common.name}
            value={name}
            onChangeText={setName}
            placeholder={t.common.examples.tomato}
            helperMessage={d.sampleHelper}
          />
          <FormInput
            label={t.common.price}
            value={price}
            onChangeText={setPrice}
            placeholder={t.common.examples.price}
            errorMessage={t.common.errors.invalidPrice}
          />
        </View>
      </Section>

      <Section title={d.unitPicker}>
        <UnitPicker value={unit} onSelect={setUnit} t={t} />
      </Section>

      <Section title={d.errorState}>
        <ErrorState
          message={t.common.errors.requestFailed}
          retryLabel={t.common.errors.retry}
          onRetry={noop}
        />
      </Section>

      <Section title={d.amountEditor}>
        <EntryAmountEditor
          t={t}
          initial={{ quantity: 500, unit: "g", note: null }}
          onSave={noop}
          onCancel={noop}
        />
      </Section>

      <Section title={d.stapleEditor}>
        <StapleEditor
          t={t}
          initial={{ isStaple: true, stapleFloorQty: 1, stapleFloorUnit: "kg" }}
          onSave={noop}
          onCancel={noop}
        />
      </Section>

      <Section title={d.priceCapture}>
        <PriceCaptureEditor
          t={t}
          currency="EUR"
          initial={{ priceMinor: 249, packQty: 500, packUnit: "g" }}
          onSave={noop}
          onCancel={noop}
        />
      </Section>

      <Section title={d.confirmDialog}>
        <Pressable
          onPress={() => setDialogOpen(true)}
          style={styles.openButton}
        >
          <Text style={styles.openButtonText}>{d.openDialog}</Text>
        </Pressable>
        <ConfirmDialog
          visible={dialogOpen}
          message={d.confirmMessage}
          cancelLabel={t.common.cancel}
          confirmLabel={t.common.remove}
          onCancel={() => setDialogOpen(false)}
          onConfirm={() => setDialogOpen(false)}
        />
      </Section>
    </ScrollView>
  );
}

function Section({
  title,
  note,
  children,
}: {
  title: string;
  note?: string;
  children: ReactNode;
}) {
  return (
    <View style={styles.card}>
      <Text style={styles.label}>{title}</Text>
      {note ? <Text style={styles.note}>{note}</Text> : null}
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.offWhite,
  },
  content: {
    paddingHorizontal: 16,
    paddingTop: 20,
    paddingBottom: 32,
  },
  title: {
    fontSize: 28,
    fontWeight: "700",
    color: colors.darkNavy,
  },
  subtitle: {
    marginTop: 4,
    fontSize: 13,
    color: colors.mutedGray,
  },
  languageRow: {
    flexDirection: "row",
    gap: 8,
    marginTop: 12,
    marginBottom: 18,
  },
  chip: {
    borderRadius: 999,
    borderWidth: 1,
    borderColor: colors.dividerGray,
    backgroundColor: colors.white,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  chipSelected: {
    backgroundColor: colors.vividOrange,
    borderColor: colors.vividOrange,
  },
  chipText: {
    fontSize: 13,
    fontWeight: "600",
    color: colors.darkNavy,
  },
  chipTextSelected: {
    color: colors.white,
  },
  groupTitle: {
    fontSize: 20,
    fontWeight: "700",
    color: colors.darkNavy,
    marginTop: 8,
    marginBottom: 12,
  },
  card: {
    backgroundColor: colors.white,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: colors.dividerGray,
    padding: 18,
    marginBottom: 12,
  },
  label: {
    fontSize: 15,
    fontWeight: "700",
    color: colors.darkNavy,
    marginBottom: 12,
  },
  note: {
    fontSize: 12,
    color: colors.mutedGray,
    marginTop: -6,
    marginBottom: 12,
  },
  swatchGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    rowGap: 12,
  },
  swatchItem: {
    flexDirection: "row",
    alignItems: "center",
    flexBasis: "50%",
    minWidth: 160,
    flexGrow: 1,
  },
  swatch: {
    width: 36,
    height: 36,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.dividerGray,
    marginRight: 10,
  },
  swatchText: {
    flexShrink: 1,
  },
  tokenName: {
    fontSize: 13,
    fontWeight: "600",
    color: colors.darkNavy,
  },
  tokenValue: {
    fontSize: 12,
    color: colors.mutedGray,
  },
  scaleRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 6,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.dividerGray,
  },
  scaleValue: {
    width: 40,
    fontSize: 12,
    fontWeight: "600",
    color: colors.mutedGray,
  },
  scaleCount: {
    marginLeft: 8,
    fontSize: 12,
    color: colors.mutedGray,
  },
  typeSample: {
    flex: 1,
    color: colors.darkNavy,
  },
  radiusGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 12,
  },
  radiusItem: {
    alignItems: "center",
    width: 72,
  },
  radiusBox: {
    width: 56,
    height: 56,
    backgroundColor: colors.paleOrange,
    borderWidth: 1,
    borderColor: colors.vividOrange,
    marginBottom: 6,
  },
  spacingTrack: {
    flex: 1,
  },
  spacingBar: {
    height: 12,
    borderRadius: 4,
    backgroundColor: colors.vividOrange,
  },
  cardGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
  },
  stack: {
    gap: 8,
  },
  formStack: {
    gap: 16,
  },
  openButton: {
    alignSelf: "flex-start",
    backgroundColor: colors.vividOrange,
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  openButtonText: {
    color: colors.white,
    fontSize: 14,
    fontWeight: "700",
  },
});
