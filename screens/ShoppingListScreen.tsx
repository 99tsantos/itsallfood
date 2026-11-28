import { useQueryClient } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { ApiError } from "../apis/client";
import type { Ingredient } from "../apis/ingredients";
import {
  createPantryEntry,
  getPantry,
  updatePantryEntry,
} from "../apis/pantry";
import type { ShoppingListEntry } from "../apis/shoppingLists";
import type { Supermarket } from "../apis/types";
import ConfirmDialog from "../components/ConfirmDialog";
import EntryAmountEditor, {
  type EntryAmount,
} from "../components/EntryAmountEditor";
import ErrorState from "../components/ErrorState";
import IngredientList from "../components/IngredientList";
import IngredientModal from "../components/IngredientModal";
import IngredientTypeahead from "../components/IngredientTypeahead";
import InventoryEntryRow from "../components/InventoryEntryRow";
import PriceCaptureEditor, {
  type PriceCaptureInput,
} from "../components/PriceCaptureEditor";
import SupermarketCombobox from "../components/SupermarketCombobox";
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
import { colors } from "../theme/colors";

export default function ShoppingListScreen({
  t,
}: {
  t: TranslationDictionary;
}) {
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
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [priceCaptureEntryId, setPriceCaptureEntryId] = useState<string | null>(
    null,
  );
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
    } catch (error) {
      console.error(error);
      showApiError(error, t.common.errors.requestFailed);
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
    } catch (error) {
      console.error(error);
      showApiError(error, t.common.errors.requestFailed);
    }
  };

  const handleSaveAmount = async (entryId: string, amount: EntryAmount) => {
    try {
      await updateEntryMutation.mutateAsync({
        id: entryId,
        payload: amount,
      });
      setExpandedId(null);
    } catch (error) {
      console.error(error);
      showApiError(error, t.common.errors.requestFailed);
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
      setPriceCaptureEntryId(null);
    } catch (error) {
      console.error(error);
      showApiError(error, t.common.errors.requestFailed);
    }
  };

  const handleRemoveEntry = async (entryId: string) => {
    try {
      await deleteEntryMutation.mutateAsync(entryId);
    } catch (error) {
      console.error(error);
      showApiError(error, t.common.errors.requestFailed);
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
    } catch (error) {
      console.error(error);
      showApiError(error, t.common.errors.requestFailed);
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
    } catch (error) {
      console.error(error);
      showApiError(error, t.common.errors.requestFailed);
    }
  };

  const checkedCount = entries.filter((entry) => entry.checked).length;

  const handleFinishList = async () => {
    const checkedEntries = entries.filter((entry) => entry.checked);
    if (checkedEntries.length === 0 || finishing) {
      return;
    }

    setFinishing(true);

    try {
      // Completion records the trip server-side: the checked entries stay on
      // the completed list as its record (and are what the estimate prices),
      // and the unchecked ones move to a fresh current list. A 409 means this
      // trip was already finished elsewhere, so the pantry was merged there.
      if (shoppingListId) {
        try {
          await completeListMutation.mutateAsync(shoppingListId);
        } catch (error) {
          if (error instanceof ApiError && error.status === 409) {
            void queryClient.invalidateQueries({
              queryKey: shoppingListKeys.all,
            });
            return;
          }
          throw error;
        }
      }

      const freshPantry = await getPantry();
      let nextPantry = [...freshPantry];

      for (const entry of checkedEntries) {
        const entryQuantity = entry.quantity ?? null;
        const entryUnit = entry.unit ?? null;
        const existingIndex = nextPantry.findIndex(
          (pantryEntry) =>
            pantryEntry.ingredientId === entry.ingredientId &&
            (pantryEntry.unit ?? null) === entryUnit,
        );

        if (entryQuantity == null) {
          const hasAnyPantryRow = nextPantry.some(
            (pantryEntry) => pantryEntry.ingredientId === entry.ingredientId,
          );
          if (!hasAnyPantryRow) {
            const createdEntry = await createPantryEntry({
              ingredientId: entry.ingredientId,
              quantity: null,
              unit: null,
              note: entry.note ?? null,
            });
            nextPantry = [createdEntry, ...nextPantry];
          }
          continue;
        }

        if (existingIndex >= 0) {
          const existing = nextPantry[existingIndex];
          const existingQuantity = existing.quantity ?? 0;
          const updatedEntry = await updatePantryEntry(existing.id, {
            quantity: existingQuantity + entryQuantity,
          });
          nextPantry[existingIndex] = updatedEntry;
        } else {
          const createdEntry = await createPantryEntry({
            ingredientId: entry.ingredientId,
            quantity: entryQuantity,
            unit: entryUnit,
            note: entry.note ?? null,
          });
          nextPantry = [createdEntry, ...nextPantry];
        }
      }

      void queryClient.invalidateQueries({ queryKey: pantryKeys.all });
      void queryClient.invalidateQueries({ queryKey: shoppingListKeys.all });
    } catch (error) {
      console.error(error);
      showApiError(error, t.common.errors.requestFailed);
    } finally {
      setFinishing(false);
    }
  };

  const totalLabel =
    estimate?.currency && estimate.totalMinor != null
      ? `~${formatMoney(estimate.totalMinor, estimate.currency)}`
      : null;

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>{t.screenTitles.shoppingList}</Text>
        <Pressable
          onPress={handleFinishList}
          disabled={checkedCount === 0 || finishing}
          style={[
            styles.finishButton,
            (checkedCount === 0 || finishing) && styles.finishButtonDisabled,
          ]}
        >
          <Text
            style={[
              styles.finishButtonText,
              (checkedCount === 0 || finishing) &&
                styles.finishButtonTextDisabled,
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

      <View style={styles.storeRow}>
        <Pressable
          onPress={() => setStoreEditorOpen((open) => !open)}
          style={styles.storeChip}
        >
          <Text style={styles.storeChipText}>
            {currentList?.supermarket?.name ??
              t.shoppingList.storeChipPlaceholder}
          </Text>
        </Pressable>
        {currentList?.supermarket ? (
          <Pressable onPress={handleClearStore} style={styles.storeClear}>
            <Text style={styles.storeClearText}>
              {t.shoppingList.storeClear}
            </Text>
          </Pressable>
        ) : null}
      </View>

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

      {totalLabel && estimate ? (
        <Pressable
          onPress={() => setUnpricedOpen((open) => !open)}
          style={styles.totalRow}
        >
          <Text style={styles.totalText}>
            {totalLabel}
            {" · "}
            {t.shoppingList.pricedInfo
              .replace("{priced}", String(estimate.pricedCount))
              .replace(
                "{total}",
                String(estimate.pricedCount + estimate.unpricedCount),
              )}
          </Text>
        </Pressable>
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
          const quantityText = formatEntryQuantity(entry.quantity, entry.unit, {
            qb: t.units.qb,
            times: t.units.times,
          });
          const noteText = entry.note ? ` · ${entry.note}` : "";
          const expanded = expandedId === entry.id;
          const estimateRow = estimateRowsByEntryId.get(entry.id);
          const candidate = estimateRow?.candidate ?? null;
          const priceText = candidate
            ? ` · ${formatMoney(candidate.priceMinor, candidate.currency)}`
            : "";
          const priceExpanded = priceCaptureEntryId === entry.id;
          const prefill = estimateRow?.prefill ?? null;
          const fixedStore = currentList?.supermarket ?? null;
          const prefillInitial =
            prefill && currency && prefill.currency === currency
              ? {
                  priceMinor: prefill.priceMinor,
                  packQty: prefill.packQty,
                  packUnit: prefill.packUnit,
                  brand: prefill.brand,
                }
              : null;

          return (
            <View>
              <InventoryEntryRow
                name={entry.ingredient?.name ?? t.common.ingredientFallback}
                meta={`${quantityText}${noteText}${priceText}`}
                onRemove={() => handleRemoveEntry(entry.id)}
                checked={entry.checked}
                leading={
                  <Pressable
                    onPress={() => handleToggleChecked(entry.id, entry.checked)}
                    style={[
                      styles.checkButton,
                      entry.checked && styles.checkButtonChecked,
                    ]}
                  >
                    <Text style={styles.checkButtonText}>
                      {entry.checked ? "✓" : ""}
                    </Text>
                  </Pressable>
                }
              />
              <Pressable
                onPress={() => setExpandedId(expanded ? null : entry.id)}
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
                  initial={{
                    quantity: entry.quantity ?? null,
                    unit: entry.unit ?? null,
                    note: entry.note ?? null,
                  }}
                  saving={updateEntryMutation.isPending}
                  onSave={(amount) => handleSaveAmount(entry.id, amount)}
                  onCancel={() => setExpandedId(null)}
                />
              ) : null}
              <Pressable
                onPress={() =>
                  setPriceCaptureEntryId(priceExpanded ? null : entry.id)
                }
                style={styles.editToggle}
              >
                <Text style={styles.editToggleText}>
                  {priceExpanded ? "−" : t.shoppingList.logPrice}
                </Text>
              </Pressable>
              {priceExpanded && currency ? (
                <PriceCaptureEditor
                  t={t}
                  currency={currency}
                  initial={{
                    supermarketId:
                      fixedStore?.id ?? prefill?.supermarketId ?? null,
                    supermarketName:
                      fixedStore?.name ?? prefill?.supermarketName ?? null,
                    priceMinor: prefillInitial?.priceMinor ?? null,
                    packQty: prefillInitial?.packQty ?? null,
                    packUnit: prefillInitial?.packUnit ?? null,
                    brand: prefillInitial?.brand ?? null,
                  }}
                  showStorePicker={!fixedStore}
                  saving={logPriceMutation.isPending}
                  onSave={(input) => handleSaveEntryPrice(entry, input)}
                  onCancel={() => setPriceCaptureEntryId(null)}
                />
              ) : null}
            </View>
          );
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.offWhite,
    paddingHorizontal: 16,
    paddingTop: 20,
    paddingBottom: 16,
  },
  title: {
    fontSize: 28,
    fontWeight: "700",
    color: colors.darkNavy,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 16,
  },
  finishButton: {
    backgroundColor: colors.vividOrange,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  finishButtonDisabled: {
    backgroundColor: colors.dividerGray,
  },
  finishButtonText: {
    fontSize: 14,
    fontWeight: "700",
    color: colors.white,
  },
  finishButtonTextDisabled: {
    color: colors.mutedGray,
  },
  storeRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginBottom: 8,
  },
  storeChip: {
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.dividerGray,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  storeChipText: {
    fontSize: 13,
    fontWeight: "600",
    color: colors.darkNavy,
  },
  storeClear: {
    paddingVertical: 4,
  },
  storeClearText: {
    fontSize: 13,
    fontWeight: "600",
    color: colors.vividOrange,
  },
  totalRow: {
    alignSelf: "flex-start",
    marginBottom: 10,
  },
  totalText: {
    fontSize: 14,
    fontWeight: "700",
    color: colors.darkNavy,
  },
  unpricedPanel: {
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.dividerGray,
    borderRadius: 12,
    padding: 12,
    marginBottom: 12,
    gap: 4,
  },
  unpricedTitle: {
    fontSize: 12,
    fontWeight: "700",
    color: colors.mutedGray,
    marginBottom: 2,
  },
  unpricedRow: {
    fontSize: 13,
    color: colors.darkNavy,
  },
  checkButton: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 1.5,
    borderColor: colors.vividOrange,
    backgroundColor: colors.white,
    justifyContent: "center",
    alignItems: "center",
    marginRight: 12,
  },
  checkButtonChecked: {
    backgroundColor: colors.vividOrange,
  },
  checkButtonText: {
    fontSize: 14,
    fontWeight: "700",
    color: colors.white,
  },
  editToggle: {
    alignSelf: "flex-end",
    paddingVertical: 4,
    paddingHorizontal: 8,
  },
  editToggleText: {
    fontSize: 12,
    fontWeight: "600",
    color: colors.vividOrange,
  },
});
