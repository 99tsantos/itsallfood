import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useQueryClient } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { Pressable, Text, View } from "react-native";

import { ApiError } from "../apis/client";
import type { Ingredient } from "../apis/ingredients";
import type { ShoppingListEntry } from "../apis/shoppingLists";
import type { Supermarket } from "../apis/types";
import ConfirmDialog from "../components/ConfirmDialog";
import EntryAmountEditor, {
  type EntryAmount,
} from "../components/EntryAmountEditor";
import EntrySheet from "../components/EntrySheet";
import ErrorState from "../components/ErrorState";
import IngredientList from "../components/IngredientList";
import IngredientModal from "../components/IngredientModal";
import IngredientTypeahead from "../components/IngredientTypeahead";
import InventoryEntryRow from "../components/InventoryEntryRow";
import PriceCaptureEditor, {
  type PriceCaptureInput,
} from "../components/PriceCaptureEditor";
import ScreenHeader, { HeaderChip } from "../components/ScreenHeader";
import SupermarketCombobox from "../components/SupermarketCombobox";
import { expenseKeys } from "../hooks/queries/useExpenses";
import {
  useIngredientsQuery,
  useLogPrice,
} from "../hooks/queries/useIngredients";
import { pantryKeys, usePantryQuery } from "../hooks/queries/usePantry";
import {
  shoppingListKeys,
  useAddShoppingListEntry,
  useCompleteShoppingList,
  useCurrentShoppingListQuery,
  useDeleteShoppingListEntry,
  useShoppingListEstimate,
  useUpdateShoppingList,
  useUpdateShoppingListEntry,
} from "../hooks/queries/useShoppingLists";
import { useAppCurrency } from "../hooks/useAppCurrency";
import { useIngredientCreateSheet } from "../hooks/useIngredientCreateSheet";
import { useIngredientStatusMap } from "../hooks/useIngredientStatusMap";
import { useQuickAddIngredient } from "../hooks/useQuickAddIngredient";
import type { TranslationDictionary } from "../i18n";
import { formatMoney } from "../lib/money";
import { showApiError, showSuccess } from "../lib/toast";
import { formatEntryQuantity } from "../lib/units";
import { makeStyles, useTheme } from "../theme/ThemeProvider";
import { radius, size, space, text } from "../theme/tokens";

export default function ShoppingListScreen({
  t,
}: {
  t: TranslationDictionary;
}) {
  const styles = useStyles();
  const { color } = useTheme();
  const queryClient = useQueryClient();
  const { data: ingredients = [], isLoading: ingredientsLoading } =
    useIngredientsQuery();
  const { data: pantryEntries = [] } = usePantryQuery();
  const {
    data: currentList,
    isLoading: listLoading,
    isError: listError,
    refetch: refetchList,
  } = useCurrentShoppingListQuery(t.shoppingList.defaultName);
  const { data: estimate = null } = useShoppingListEstimate(
    currentList?.id ?? null,
  );
  const shoppingListId = currentList?.id ?? null;
  const entries: ShoppingListEntry[] = currentList?.entries ?? [];
  const [searchText, setSearchText] = useState("");
  const [finishing, setFinishing] = useState(false);
  // The row sheet: its action list, or one of its editors.
  const [sheet, setSheet] = useState<{
    entryId: string;
    mode: "menu" | "amount" | "price";
  } | null>(null);
  const [storeEditorOpen, setStoreEditorOpen] = useState(false);
  const [storeName, setStoreName] = useState("");
  const [unpricedOpen, setUnpricedOpen] = useState(false);
  const [pendingPantryAdd, setPendingPantryAdd] = useState<Ingredient | null>(
    null,
  );
  const addEntryMutation = useAddShoppingListEntry();
  const updateEntryMutation = useUpdateShoppingListEntry();
  const deleteEntryMutation = useDeleteShoppingListEntry();
  const updateListMutation = useUpdateShoppingList();
  const completeListMutation = useCompleteShoppingList();
  const logPriceMutation = useLogPrice();
  const { currency } = useAppCurrency();
  const loading = ingredientsLoading || listLoading;
  const {
    createForm,
    setCreateForm,
    createSheetOpen,
    submittingIngredient,
    setSubmittingIngredient,
    resetCreateSheet,
    openCreateSheet,
  } = useIngredientCreateSheet();

  const ingredientStatusMap = useIngredientStatusMap(pantryEntries, entries);

  const estimateRowsByEntryId = useMemo(
    () => new Map((estimate?.rows ?? []).map((row) => [row.entryId, row])),
    [estimate],
  );

  const sheetEntry = sheet
    ? (entries.find((entry) => entry.id === sheet.entryId) ?? null)
    : null;

  const quantityTextFor = (entry: ShoppingListEntry) =>
    formatEntryQuantity(entry.quantity, entry.unit, {
      qb: t.units.qb,
      times: t.units.times,
    });

  // With a store set on the list, only that store's own price may prefill:
  // another store's price would be saved under this one.
  const priceInitialFor = (entry: ShoppingListEntry) => {
    const prefill = estimateRowsByEntryId.get(entry.id)?.prefill ?? null;
    const fixedStore = currentList?.supermarket ?? null;
    const samePrice =
      prefill &&
      currency &&
      prefill.currency === currency &&
      (!fixedStore || prefill.supermarketId === fixedStore.id)
        ? prefill
        : null;
    return {
      supermarketId: fixedStore?.id ?? prefill?.supermarketId ?? null,
      supermarketName: fixedStore?.name ?? prefill?.supermarketName ?? null,
      priceMinor: samePrice?.priceMinor ?? null,
      packQty: samePrice?.packQty ?? null,
      packUnit: samePrice?.packUnit ?? null,
      brand: samePrice?.brand ?? null,
    };
  };

  const performAdd = async (ingredient: Ingredient) => {
    try {
      if (!shoppingListId) {
        return;
      }

      await addEntryMutation.mutateAsync({
        shoppingListId,
        ingredientId: ingredient.id,
      });

      setSearchText("");
    } catch {
      // Reported by the global mutation toast (lib/queryClient.ts).
    }
  };

  const handleAddIngredient = async (ingredient: Ingredient) => {
    // Soft guard only: warn when it's already in the pantry, never block.
    if (ingredientStatusMap[ingredient.id]?.inPantry) {
      setPendingPantryAdd(ingredient);
      return;
    }

    await performAdd(ingredient);
  };

  const { handleSubmitCreateIngredient } = useQuickAddIngredient({
    ingredients,
    createForm,
    setSubmitting: setSubmittingIngredient,
    resetCreateSheet,
    setSearchText,
    onAddToInventory: handleAddIngredient,
  });

  const handleToggleChecked = async (entryId: string, checked: boolean) => {
    try {
      await updateEntryMutation.mutateAsync({
        id: entryId,
        payload: { checked: !checked },
      });
    } catch {
      // Reported by the global mutation toast (lib/queryClient.ts).
    }
  };

  const handleSaveAmount = async (entryId: string, amount: EntryAmount) => {
    try {
      await updateEntryMutation.mutateAsync({
        id: entryId,
        payload: amount,
      });
      setSheet(null);
    } catch {
      // Reported by the global mutation toast (lib/queryClient.ts).
    }
  };

  const handleSaveEntryPrice = async (
    entry: ShoppingListEntry,
    input: PriceCaptureInput,
  ) => {
    try {
      await logPriceMutation.mutateAsync({
        ingredientId: entry.ingredientId,
        observation: input,
      });
      showSuccess(t.shoppingList.priceLogged);
      setSheet(null);
    } catch {
      // Reported by the global mutation toast (lib/queryClient.ts).
    }
  };

  const handleRemoveEntry = async (entryId: string) => {
    setSheet(null);
    try {
      await deleteEntryMutation.mutateAsync(entryId);
    } catch {
      // Reported by the global mutation toast (lib/queryClient.ts).
    }
  };

  const handleSelectStore = async (supermarket: Supermarket) => {
    if (!shoppingListId) {
      return;
    }

    try {
      await updateListMutation.mutateAsync({
        id: shoppingListId,
        payload: { supermarketId: supermarket.id },
      });
      setStoreEditorOpen(false);
      setStoreName("");
    } catch {
      // Reported by the global mutation toast (lib/queryClient.ts).
    }
  };

  const handleClearStore = async () => {
    if (!shoppingListId) {
      return;
    }

    try {
      await updateListMutation.mutateAsync({
        id: shoppingListId,
        payload: { supermarketId: null },
      });
      setStoreEditorOpen(false);
    } catch {
      // Reported by the global mutation toast (lib/queryClient.ts).
    }
  };

  const checkedCount = entries.filter((entry) => entry.checked).length;

  const handleFinishList = async () => {
    if (!shoppingListId || checkedCount === 0 || finishing) {
      return;
    }

    setFinishing(true);

    try {
      // Completion records the trip server-side in one transaction: the
      // checked entries stay on the completed list as its record (and are
      // what the estimate prices), they are merged into the pantry, and the
      // unchecked ones move to a fresh current list. A 409 means this trip
      // was already finished (and merged) elsewhere.
      try {
        const completed =
          await completeListMutation.mutateAsync(shoppingListId);
        // The snapshot only prices the checked entries, so use the server's
        // recorded total in its recorded currency, not the on-screen one.
        const recordedTotal =
          completed.estimatedTotalMinor != null && completed.estimatedCurrency
            ? `~${formatMoney(completed.estimatedTotalMinor, completed.estimatedCurrency, t.locale)}`
            : null;
        showSuccess(
          recordedTotal
            ? t.shoppingList.tripRecordedWithTotal.replace(
                "{total}",
                recordedTotal,
              )
            : t.shoppingList.tripRecorded,
        );
      } catch (error) {
        // A timeout can hide a finish that did commit: refetch either way so
        // the screen never keeps (and adds to) the completed list's id.
        void queryClient.invalidateQueries({
          queryKey: shoppingListKeys.all,
        });
        void queryClient.invalidateQueries({ queryKey: pantryKeys.all });
        void queryClient.invalidateQueries({ queryKey: expenseKeys.all });
        if (error instanceof ApiError && error.status === 409) {
          return;
        }
        throw error;
      }
    } catch (error) {
      console.error(error);
      showApiError(error, t.common.errors.requestFailed);
    } finally {
      setFinishing(false);
    }
  };

  const totalLabel =
    estimate?.currency && estimate.totalMinor != null
      ? `~${formatMoney(estimate.totalMinor, estimate.currency, t.locale)}`
      : null;

  return (
    <View style={styles.container}>
      <ScreenHeader title={t.screenTitles.shoppingList}>
        <View style={styles.storeRow}>
          <HeaderChip
            label={
              currentList?.supermarket?.name ??
              t.shoppingList.storeChipPlaceholder
            }
            selected={!!currentList?.supermarket}
            onPress={() => setStoreEditorOpen((open) => !open)}
          />
          {currentList?.supermarket ? (
            <HeaderChip
              label={t.shoppingList.storeClear}
              onPress={handleClearStore}
            />
          ) : null}
        </View>
        {totalLabel && estimate ? (
          <Pressable
            onPress={() => setUnpricedOpen((open) => !open)}
            accessibilityRole="button"
            accessibilityState={{ expanded: unpricedOpen }}
          >
            <Text style={styles.totalCaption}>
              {t.shoppingList.pricedInfo
                .replace("{priced}", String(estimate.pricedCount))
                .replace(
                  "{total}",
                  String(estimate.pricedCount + estimate.unpricedCount),
                )}
            </Text>
            <Text style={styles.totalValue}>{totalLabel}</Text>
          </Pressable>
        ) : null}
      </ScreenHeader>

      <View style={styles.body}>
        {storeEditorOpen ? (
          <SupermarketCombobox
            value={storeName}
            onChangeText={setStoreName}
            selectedId={currentList?.supermarketId ?? null}
            onSelect={(supermarket) => {
              if (supermarket) {
                void handleSelectStore(supermarket);
              }
            }}
            placeholder={t.shoppingList.storeChipPlaceholder}
            createLabel={(name) =>
              t.shoppingList.createWithName.replace("{name}", name)
            }
          />
        ) : null}

        {unpricedOpen && estimate ? (
          <View style={styles.unpricedPanel}>
            {estimate.unpricedCount > 0 ? (
              <>
                <Text style={styles.unpricedTitle}>
                  {t.shoppingList.unpricedTitle}
                </Text>
                {estimate.rows
                  .filter((row) => !row.candidate)
                  .map((row) => (
                    <Text key={row.entryId} style={styles.unpricedRow}>
                      {row.ingredientName}
                    </Text>
                  ))}
              </>
            ) : null}
            {estimate.otherCurrencies.map((other) => (
              <Text key={other.currency} style={styles.unpricedRow}>
                {t.shoppingList.otherCurrencies
                  .replace("{count}", String(other.count))
                  .replace("{currency}", other.currency)}
              </Text>
            ))}
          </View>
        ) : null}

        <IngredientTypeahead
          t={t}
          ingredients={ingredients}
          value={searchText}
          onChangeText={setSearchText}
          onCreate={openCreateSheet}
          context="shopping-list"
          onSelect={handleAddIngredient}
          excludeIds={[]}
          statusMap={ingredientStatusMap}
        />

        <IngredientModal
          visible={createSheetOpen}
          mode="create"
          form={createForm}
          onChangeField={(field, value) =>
            setCreateForm((current) => ({ ...current, [field]: value }))
          }
          onClose={resetCreateSheet}
          onSubmit={handleSubmitCreateIngredient}
          submitting={submittingIngredient}
          t={t}
        />

        <ConfirmDialog
          visible={pendingPantryAdd !== null}
          message={
            pendingPantryAdd
              ? t.shoppingList.alreadyInPantryConfirm.replace(
                  "{name}",
                  pendingPantryAdd.name,
                )
              : ""
          }
          cancelLabel={t.common.cancel}
          confirmLabel={t.shoppingList.addAnyway}
          onCancel={() => setPendingPantryAdd(null)}
          onConfirm={() => {
            const ingredient = pendingPantryAdd;
            setPendingPantryAdd(null);
            if (ingredient) {
              void performAdd(ingredient);
            }
          }}
        />

        {listError && !loading ? (
          <ErrorState
            message={t.common.errors.requestFailed}
            retryLabel={t.common.errors.retry}
            onRetry={() => void refetchList()}
          />
        ) : null}

        <IngredientList
          title={t.shoppingList.sectionTitle}
          items={entries}
          loading={loading}
          emptyText={t.shoppingList.emptyState}
          renderItem={(entry) => {
            const name = entry.ingredient?.name ?? t.common.ingredientFallback;
            const candidate =
              estimateRowsByEntryId.get(entry.id)?.candidate ?? null;
            // "2 × €1.20" when the entry needs more than one pack.
            const packText =
              candidate && candidate.packCount > 1
                ? `${candidate.packCount} × ${formatMoney(candidate.priceMinor, candidate.currency, t.locale)}`
                : null;
            const meta = [candidate?.supermarketName, packText, entry.note]
              .filter(Boolean)
              .join(" · ");

            return (
              <InventoryEntryRow
                name={name}
                meta={meta}
                checked={entry.checked}
                onPress={() => setSheet({ entryId: entry.id, mode: "menu" })}
                actionsLabel={t.common.rowActions.replace("{name}", name)}
                leading={
                  <Pressable
                    onPress={() => handleToggleChecked(entry.id, entry.checked)}
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked: entry.checked }}
                    accessibilityLabel={name}
                    hitSlop={11}
                    style={[
                      styles.checkButton,
                      entry.checked && styles.checkButtonChecked,
                    ]}
                  >
                    {entry.checked ? (
                      <MaterialCommunityIcons
                        name="check"
                        size={18}
                        color={color.onFill}
                      />
                    ) : null}
                  </Pressable>
                }
                trailing={
                  <>
                    <Pressable
                      onPress={() =>
                        setSheet({ entryId: entry.id, mode: "amount" })
                      }
                      accessibilityRole="button"
                      accessibilityLabel={`${t.common.editAmount}: ${quantityTextFor(entry)}`}
                      hitSlop={space.sm}
                      style={styles.quantityChip}
                    >
                      <Text style={styles.quantityChipText}>
                        {quantityTextFor(entry)}
                      </Text>
                    </Pressable>
                    {candidate ? (
                      <Pressable
                        onPress={() =>
                          setSheet({ entryId: entry.id, mode: "price" })
                        }
                        accessibilityRole="button"
                        accessibilityLabel={`${t.shoppingList.logPrice}: ${formatMoney(candidate.lineTotalMinor, candidate.currency, t.locale)}`}
                        hitSlop={space.md}
                      >
                        <Text style={styles.priceText}>
                          {formatMoney(
                            candidate.lineTotalMinor,
                            candidate.currency,
                            t.locale,
                          )}
                        </Text>
                      </Pressable>
                    ) : currency ? (
                      <Pressable
                        onPress={() =>
                          setSheet({ entryId: entry.id, mode: "price" })
                        }
                        accessibilityRole="button"
                        hitSlop={space.md}
                        style={styles.addPriceButton}
                      >
                        <MaterialCommunityIcons
                          name="plus"
                          size={16}
                          color={color.ink}
                        />
                        <Text style={styles.addPriceText}>
                          {t.common.addPrice}
                        </Text>
                      </Pressable>
                    ) : null}
                  </>
                }
              />
            );
          }}
        />
      </View>

      {sheetEntry ? (
        <EntrySheet
          visible
          title={sheetEntry.ingredient?.name ?? t.common.ingredientFallback}
          subtitle={quantityTextFor(sheetEntry)}
          closeLabel={t.common.close}
          onClose={() => setSheet(null)}
          actions={[
            {
              key: "amount",
              label: t.common.editAmount,
              icon: "pencil",
              onPress: () =>
                setSheet({ entryId: sheetEntry.id, mode: "amount" }),
            },
            ...(currency
              ? [
                  {
                    key: "price",
                    label: t.shoppingList.logPrice,
                    icon: "tag-outline" as const,
                    onPress: () =>
                      setSheet({ entryId: sheetEntry.id, mode: "price" }),
                  },
                ]
              : []),
            {
              key: "remove",
              label: t.common.remove,
              icon: "delete-outline",
              destructive: true,
              onPress: () => handleRemoveEntry(sheetEntry.id),
            },
          ]}
        >
          {sheet?.mode === "amount" ? (
            <EntryAmountEditor
              t={t}
              initial={{
                quantity: sheetEntry.quantity ?? null,
                unit: sheetEntry.unit ?? null,
                note: sheetEntry.note ?? null,
              }}
              saving={updateEntryMutation.isPending}
              onSave={(amount) => handleSaveAmount(sheetEntry.id, amount)}
              onCancel={() =>
                setSheet({ entryId: sheetEntry.id, mode: "menu" })
              }
            />
          ) : sheet?.mode === "price" && currency ? (
            <PriceCaptureEditor
              t={t}
              currency={currency}
              initial={priceInitialFor(sheetEntry)}
              showStorePicker={!currentList?.supermarket}
              saving={logPriceMutation.isPending}
              onSave={(input) => handleSaveEntryPrice(sheetEntry, input)}
              onCancel={() =>
                setSheet({ entryId: sheetEntry.id, mode: "menu" })
              }
            />
          ) : null}
        </EntrySheet>
      ) : null}

      <Pressable
        onPress={handleFinishList}
        disabled={checkedCount === 0 || finishing}
        accessibilityRole="button"
        style={[
          styles.finishBar,
          (checkedCount === 0 || finishing) && styles.finishBarDisabled,
        ]}
      >
        <Text
          style={[
            styles.finishBarText,
            (checkedCount === 0 || finishing) && styles.finishBarTextDisabled,
          ]}
        >
          {finishing
            ? t.shoppingList.finishing
            : checkedCount > 0
              ? `${t.shoppingList.finishList} (${checkedCount})`
              : t.shoppingList.finishList}
        </Text>
      </Pressable>
    </View>
  );
}

const useStyles = makeStyles((color) => ({
  container: {
    flex: 1,
    backgroundColor: color.ground,
  },
  body: {
    flex: 1,
    paddingHorizontal: space.lg,
    paddingTop: space.md,
  },
  storeRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.sm,
    flexWrap: "wrap",
  },
  totalCaption: {
    ...text.caption,
    color: color.onBandMuted,
  },
  totalValue: {
    ...text.display,
    color: color.onBand,
  },
  finishBar: {
    minHeight: 52,
    backgroundColor: color.accent,
    paddingHorizontal: space.lg,
    justifyContent: "center",
  },
  finishBarDisabled: {
    backgroundColor: color.tint,
  },
  finishBarText: {
    ...text.button,
    fontSize: 16,
    color: color.onAccent,
  },
  finishBarTextDisabled: {
    color: color.inkMuted,
  },
  unpricedPanel: {
    backgroundColor: color.ground,
    borderWidth: size.hairline,
    borderColor: color.line,
    borderRadius: radius.md,
    padding: space.md,
    marginBottom: space.md,
    gap: space.xs,
  },
  unpricedTitle: {
    ...text.label,
    color: color.inkMuted,
    marginBottom: 2,
  },
  unpricedRow: {
    ...text.caption,
    color: color.ink,
  },
  checkButton: {
    width: size.checkbox,
    height: size.checkbox,
    borderRadius: radius.xs,
    borderWidth: size.border,
    borderColor: color.controlBorder,
    backgroundColor: color.ground,
    justifyContent: "center",
    alignItems: "center",
  },
  checkButtonChecked: {
    backgroundColor: color.fill,
  },
  quantityChip: {
    borderWidth: size.border,
    borderColor: color.controlBorder,
    borderRadius: radius.sm,
    paddingHorizontal: space.sm,
    paddingVertical: space.xs,
  },
  quantityChipText: {
    ...text.label,
    color: color.ink,
  },
  priceText: {
    ...text.label,
    color: color.ink,
  },
  addPriceButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 2,
    paddingVertical: 2,
  },
  addPriceText: {
    ...text.label,
    color: color.ink,
    textDecorationLine: "underline",
  },
}));
