import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useMemo, useState } from "react";
import { Pressable, SectionList, Text, TextInput, View } from "react-native";

import type { Expense } from "../apis/expenses";
import type { Ingredient } from "../apis/ingredients";
import type { Supermarket } from "../apis/types";
import ConfirmDialog from "../components/ConfirmDialog";
import ErrorState from "../components/ErrorState";
import IngredientTypeahead from "../components/IngredientTypeahead";
import ScreenHeader from "../components/ScreenHeader";
import SupermarketCombobox from "../components/SupermarketCombobox";
import {
  useCreateExpense,
  useDeleteExpense,
  useExpensesQuery,
} from "../hooks/queries/useExpenses";
import {
  useCreateIngredient,
  useIngredientsQuery,
} from "../hooks/queries/useIngredients";
import { useAppCurrency } from "../hooks/useAppCurrency";
import type { TranslationDictionary } from "../i18n";
import { formatMoney } from "../lib/money";
import { parsePriceInput } from "../lib/parsePrice";
import { showApiError, showSuccess } from "../lib/toast";
import { makeStyles, useTheme } from "../theme/ThemeProvider";
import { radius, size, space, text } from "../theme/tokens";

// "YYYY-MM" month keys keep the ledger windows aligned with the API's
// month-range query parameter; day keys group the rows per calendar day.
const pad2 = (value: number) => String(value).padStart(2, "0");
const monthKey = (date: Date) =>
  `${date.getFullYear()}-${pad2(date.getMonth() + 1)}`;
const dayKey = (date: Date) =>
  `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;

const shiftMonth = (month: string, delta: number) => {
  const [year, monthIndex] = month.split("-").map(Number);
  const date = new Date(year, monthIndex - 1 + delta, 1);
  return monthKey(date);
};

const formatMonthLabel = (month: string, locale: string) => {
  const [year, monthIndex] = month.split("-").map(Number);
  return new Date(year, monthIndex - 1, 1).toLocaleDateString(locale, {
    month: "long",
    year: "numeric",
  });
};

const formatDayLabel = (key: string, locale: string) => {
  const [year, monthIndex, day] = key.split("-").map(Number);
  return new Date(year, monthIndex - 1, day).toLocaleDateString(locale, {
    weekday: "short",
    day: "numeric",
    month: "short",
  });
};

export default function ExpenseLedgerScreen({
  t,
}: {
  t: TranslationDictionary;
}) {
  const styles = useStyles();
  const { color } = useTheme();
  const { currency } = useAppCurrency();
  const createIngredientMutation = useCreateIngredient();
  const createExpenseMutation = useCreateExpense();
  const deleteExpenseMutation = useDeleteExpense();

  const [month, setMonth] = useState(monthKey(new Date()));
  const {
    data,
    isLoading: monthLoading,
    isError: monthError,
    refetch: refetchMonth,
  } = useExpensesQuery(month);

  const { data: ingredients = [] } = useIngredientsQuery();

  // Add-form state: amount typed as text (parsed on submit), and the
  // optional ingredient/store links as name text + selected object.
  const [amountText, setAmountText] = useState("");
  const [ingredientSearch, setIngredientSearch] = useState("");
  const [selectedIngredient, setSelectedIngredient] =
    useState<Ingredient | null>(null);
  const [storeSearch, setStoreSearch] = useState("");
  const [selectedStore, setSelectedStore] = useState<Supermarket | null>(null);
  const [noteText, setNoteText] = useState("");
  const [pendingDelete, setPendingDelete] = useState<Expense | null>(null);

  const currentMonth = monthKey(new Date());
  const nextMonthDisabled = month >= currentMonth;

  const totalsLabel = (data?.totals ?? [])
    .map((total) => formatMoney(total.totalMinor, total.currency, t.locale))
    .join(" · ");

  const sections = useMemo(() => {
    const rows = data?.rows ?? [];
    const today = dayKey(new Date());
    const groups = new Map<string, Expense[]>();
    for (const row of rows) {
      const key = dayKey(new Date(row.spentAt));
      groups.set(key, [...(groups.get(key) ?? []), row]);
    }
    return [...groups.entries()].map(([key, sectionRows]) => ({
      key,
      title: key === today ? t.expenses.today : formatDayLabel(key, t.locale),
      data: sectionRows,
    }));
  }, [data, t.expenses.today, t.locale]);

  const handleAdd = async () => {
    if (!currency) return;
    const amountMinor = parsePriceInput(amountText, currency);
    // The API rejects 0 with a generic "Invalid request"; catch it here.
    if (amountMinor == null || amountMinor <= 0) {
      showApiError(null, t.common.errors.invalidPrice);
      return;
    }

    try {
      await createExpenseMutation.mutateAsync({
        amountMinor,
        currency,
        ingredientId: selectedIngredient?.id ?? null,
        supermarketId: selectedStore?.id ?? null,
        note: noteText.trim() || null,
      });
      showSuccess(t.expenses.addedToast);
      // The API stamps the row today; jump there so it's visible.
      setMonth(monthKey(new Date()));
      setAmountText("");
      setIngredientSearch("");
      setSelectedIngredient(null);
      setStoreSearch("");
      setSelectedStore(null);
      setNoteText("");
    } catch (error) {
      showApiError(error, t.expenses.addError);
    }
  };

  const handleCreateIngredient = async (name: string) => {
    try {
      const created = await createIngredientMutation.mutateAsync({
        name: name.trim(),
      });
      setSelectedIngredient(created);
      setIngredientSearch(created.name);
      showSuccess(t.expenses.ingredientCreated);
    } catch (error) {
      showApiError(error, t.expenses.ingredientCreateError);
    }
  };

  const handleConfirmDelete = async () => {
    if (!pendingDelete || deleteExpenseMutation.isPending) return;
    // Close first so a second tap on "confirm" can't send the delete twice.
    const target = pendingDelete;
    setPendingDelete(null);
    try {
      await deleteExpenseMutation.mutateAsync(target.id);
    } catch (error) {
      showApiError(error, t.expenses.deleteError);
    }
  };

  const renderRow = ({ item }: { item: Expense }) => {
    const isEstimate = item.source === "ESTIMATE";
    // The API locks every non-MANUAL row (ESTIMATE and RECEIPT) with a 409.
    const isLocked = item.source !== "MANUAL";
    const name =
      item.ingredient?.name ??
      item.shoppingList?.name ??
      item.note ??
      t.expenses.fallbackName;
    const storeName = item.supermarket?.name ?? null;

    return (
      <View style={styles.row}>
        <View style={styles.rowMain}>
          <Text style={styles.rowName} numberOfLines={1}>
            {name}
          </Text>
          <View style={styles.rowMeta}>
            {storeName && <Text style={styles.rowStore}>{storeName}</Text>}
            <Text
              style={[
                styles.sourceBadge,
                isEstimate
                  ? styles.sourceBadgeEstimate
                  : styles.sourceBadgeManual,
              ]}
            >
              {isEstimate ? t.expenses.badgeEstimate : t.expenses.badgeManual}
            </Text>
          </View>
        </View>
        <Text style={styles.rowAmount}>
          {formatMoney(item.amountMinor, item.currency, t.locale)}
        </Text>
        {!isLocked && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t.expenses.deleteEntry}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            onPress={() => setPendingDelete(item)}
            style={styles.deleteButton}
          >
            <MaterialCommunityIcons
              name="delete-outline"
              size={20}
              color={color.inkMuted}
            />
          </Pressable>
        )}
      </View>
    );
  };

  const isSubmitting = createExpenseMutation.isPending;

  return (
    <View style={styles.container}>
      <ScreenHeader title={t.screenTitles.expenses} />

      <SectionList
        sections={sections}
        keyExtractor={(row) => row.id}
        renderItem={renderRow}
        renderSectionHeader={({ section }) => (
          <Text style={styles.dayHeader}>{section.title}</Text>
        )}
        contentContainerStyle={styles.listContent}
        ListHeaderComponent={
          <>
            <View style={styles.monthNav}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t.expenses.previousMonth}
                onPress={() => setMonth((value) => shiftMonth(value, -1))}
                style={styles.monthArrow}
              >
                <MaterialCommunityIcons
                  name="chevron-left"
                  size={22}
                  color={color.ink}
                />
              </Pressable>
              <Text style={styles.monthLabel}>
                {formatMonthLabel(month, t.locale)}
              </Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t.expenses.nextMonth}
                onPress={() =>
                  setMonth((value) =>
                    nextMonthDisabled ? value : shiftMonth(value, 1),
                  )
                }
                disabled={nextMonthDisabled}
                style={[
                  styles.monthArrow,
                  nextMonthDisabled && styles.monthArrowDisabled,
                ]}
              >
                <MaterialCommunityIcons
                  name="chevron-right"
                  size={22}
                  color={nextMonthDisabled ? color.inkMuted : color.ink}
                />
              </Pressable>
            </View>

            <View style={styles.totalCard}>
              {monthLoading ? (
                <Text style={styles.totalPending}>{t.common.loading}</Text>
              ) : monthError ? (
                <ErrorState
                  message={t.common.errors.requestFailed}
                  retryLabel={t.common.errors.retry}
                  onRetry={() => void refetchMonth()}
                />
              ) : (
                <>
                  <Text style={styles.totalValue}>
                    {totalsLabel || formatMoney(0, currency ?? "EUR", t.locale)}
                  </Text>
                  <Text style={styles.totalCaption}>
                    {t.expenses.monthCaption.replace(
                      "{count}",
                      String(data?.rows.length ?? 0),
                    )}
                  </Text>
                </>
              )}
            </View>

            <View style={styles.addField}>
              <Text style={styles.addFieldTitle}>{t.expenses.addTitle}</Text>
              <View style={styles.addAmountRow}>
                <TextInput
                  style={styles.amountInput}
                  value={amountText}
                  onChangeText={setAmountText}
                  placeholder={t.expenses.amountPlaceholder}
                  placeholderTextColor={color.inkPlaceholder}
                  keyboardType="decimal-pad"
                />
                <Pressable
                  accessibilityRole="button"
                  onPress={() => void handleAdd()}
                  disabled={!currency || isSubmitting}
                  style={[
                    styles.addButton,
                    (!currency || isSubmitting) && styles.addButtonDisabled,
                  ]}
                >
                  <Text style={styles.addButtonText}>
                    {isSubmitting ? t.expenses.adding : t.expenses.add}
                  </Text>
                </Pressable>
              </View>
              <IngredientTypeahead
                t={t}
                ingredients={ingredients}
                value={ingredientSearch}
                onChangeText={(text) => {
                  setIngredientSearch(text);
                  if (selectedIngredient) setSelectedIngredient(null);
                }}
                onSelect={(ingredient) => {
                  setSelectedIngredient(ingredient);
                  setIngredientSearch(ingredient.name);
                }}
                onCreate={(name) => void handleCreateIngredient(name)}
                maxResults={5}
                context="expense"
                style={styles.inlineField}
              />
              <SupermarketCombobox
                value={storeSearch}
                onChangeText={(text) => {
                  setStoreSearch(text);
                  if (selectedStore) setSelectedStore(null);
                }}
                selectedId={selectedStore?.id ?? null}
                onSelect={(supermarket) => {
                  setSelectedStore(supermarket);
                  setStoreSearch(supermarket?.name ?? "");
                }}
                placeholder={t.expenses.storePlaceholder}
                style={styles.inlineField}
              />
              <TextInput
                style={styles.noteInput}
                value={noteText}
                onChangeText={setNoteText}
                placeholder={t.expenses.notePlaceholder}
                placeholderTextColor={color.inkPlaceholder}
                maxLength={80}
              />
              <Text style={styles.addFieldHint}>{t.expenses.addHint}</Text>
            </View>

            {data && data.rows.length === 0 ? (
              <Text style={styles.emptyMonth}>{t.expenses.emptyMonth}</Text>
            ) : null}
          </>
        }
      />

      <ConfirmDialog
        visible={pendingDelete !== null}
        message={t.expenses.deleteConfirm.replace(
          "{name}",
          pendingDelete?.ingredient?.name ??
            pendingDelete?.note ??
            t.expenses.fallbackName,
        )}
        cancelLabel={t.common.cancel}
        confirmLabel={t.expenses.deleteConfirmAction}
        onCancel={() => setPendingDelete(null)}
        onConfirm={() => void handleConfirmDelete()}
      />
    </View>
  );
}

const useStyles = makeStyles((color) => ({
  container: {
    flex: 1,
    backgroundColor: color.ground,
  },
  monthNav: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: space.md,
  },
  monthArrow: {
    width: size.touch,
    height: size.touch,
    borderRadius: radius.lg,
    backgroundColor: color.ground,
    borderWidth: size.border,
    borderColor: color.controlBorder,
    alignItems: "center",
    justifyContent: "center",
  },
  monthArrowDisabled: {
    opacity: 0.4,
  },
  monthLabel: {
    ...text.bodyStrong,
    color: color.ink,
  },
  totalCard: {
    paddingVertical: space.sm,
    marginBottom: space.lg,
  },
  totalValue: {
    ...text.display,
    color: color.ink,
  },
  totalPending: {
    ...text.caption,
    color: color.inkMuted,
  },
  totalCaption: {
    ...text.caption,
    color: color.inkMuted,
    marginTop: space.xs,
  },
  addField: {
    backgroundColor: color.tint,
    borderRadius: radius.md,
    borderWidth: size.hairline,
    borderColor: color.line,
    padding: space.md,
    marginBottom: space.lg,
    gap: space.sm,
  },
  addFieldTitle: {
    ...text.label,
    color: color.ink,
  },
  addFieldHint: {
    ...text.caption,
    color: color.inkMuted,
  },
  // The add card spaces its fields with `gap`; drop the pickers' own margin.
  inlineField: {
    marginBottom: 0,
  },
  addAmountRow: {
    flexDirection: "row",
    gap: space.sm,
    alignItems: "center",
  },
  amountInput: {
    ...text.body,
    flex: 1,
    // RN-web inputs have an intrinsic min width; without this the row
    // overflows and pushes the Add button out of the card on narrow screens.
    minWidth: 0,
    backgroundColor: color.ground,
    borderRadius: radius.md,
    borderWidth: size.border,
    borderColor: color.controlBorder,
    paddingHorizontal: space.md,
    paddingVertical: space.sm,
    color: color.ink,
  },
  addButton: {
    backgroundColor: color.accent,
    borderRadius: radius.md,
    paddingHorizontal: space.lg,
    paddingVertical: space.sm,
    alignItems: "center",
    justifyContent: "center",
  },
  addButtonDisabled: {
    opacity: 0.5,
  },
  addButtonText: {
    ...text.button,
    color: color.onAccent,
  },
  noteInput: {
    ...text.body,
    backgroundColor: color.ground,
    borderRadius: radius.md,
    borderWidth: size.border,
    borderColor: color.controlBorder,
    paddingHorizontal: space.md,
    paddingVertical: space.sm,
    color: color.ink,
  },
  emptyMonth: {
    ...text.caption,
    color: color.inkMuted,
    textAlign: "center",
    paddingVertical: space.xl,
  },
  dayHeader: {
    ...text.label,
    color: color.inkMuted,
    marginTop: space.sm,
    marginBottom: space.sm,
  },
  listContent: {
    paddingHorizontal: space.lg,
    paddingTop: space.md,
    paddingBottom: space.xxl,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: color.ground,
    borderRadius: radius.md,
    borderWidth: size.hairline,
    borderColor: color.line,
    padding: space.md,
    marginBottom: space.sm,
    gap: space.sm,
  },
  rowMain: {
    flex: 1,
  },
  rowName: {
    ...text.bodyStrong,
    color: color.ink,
  },
  rowMeta: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.sm,
    marginTop: 2,
  },
  rowStore: {
    ...text.caption,
    color: color.inkMuted,
  },
  sourceBadge: {
    ...text.label,
    overflow: "hidden",
    paddingHorizontal: space.sm,
    paddingVertical: 1,
    borderRadius: radius.sm,
  },
  sourceBadgeEstimate: {
    color: color.ink,
    backgroundColor: color.tint,
  },
  sourceBadgeManual: {
    color: color.inkMuted,
    backgroundColor: color.ground,
    borderWidth: size.hairline,
    borderColor: color.line,
  },
  rowAmount: {
    ...text.bodyStrong,
    color: color.ink,
  },
  deleteButton: {
    padding: space.xs,
  },
}));
