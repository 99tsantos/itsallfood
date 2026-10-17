import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useQueryClient } from "@tanstack/react-query";

import { type Ingredient } from "../apis/ingredients";
import {
  createPantryEntry,
  getPantry,
  updatePantryEntry,
} from "../apis/pantry";
import { type ShoppingListEntry } from "../apis/shoppingLists";
import { useIngredientsQuery } from "../hooks/queries/useIngredients";
import { pantryKeys, usePantryQuery } from "../hooks/queries/usePantry";
import {
  shoppingListKeys,
  useAddShoppingListEntry,
  useCurrentShoppingListQuery,
  useDeleteShoppingListEntry,
  useUpdateShoppingListEntry,
} from "../hooks/queries/useShoppingLists";
import ConfirmDialog from "../components/ConfirmDialog";
import IngredientList from "../components/IngredientList";
import IngredientModal from "../components/IngredientModal";
import IngredientTypeahead from "../components/IngredientTypeahead";
import InventoryEntryRow from "../components/InventoryEntryRow";
import EntryAmountEditor, {
  type EntryAmount,
} from "../components/EntryAmountEditor";
import { useIngredientCreateSheet } from "../hooks/useIngredientCreateSheet";
import { useIngredientStatusMap } from "../hooks/useIngredientStatusMap";
import { useQuickAddIngredient } from "../hooks/useQuickAddIngredient";
import { formatEntryQuantity } from "../lib/units";
import { showApiError } from "../lib/toast";
import { type TranslationDictionary } from "../i18n";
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
  const shoppingListId = currentList?.id ?? null;
  const entries: ShoppingListEntry[] = currentList?.entries ?? [];
  const [searchText, setSearchText] = useState("");
  const [finishing, setFinishing] = useState(false);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [pendingPantryAdd, setPendingPantryAdd] = useState<Ingredient | null>(
    null,
  );
  const addEntryMutation = useAddShoppingListEntry();
  const updateEntryMutation = useUpdateShoppingListEntry();
  const deleteEntryMutation = useDeleteShoppingListEntry();
  const loading = ingredientsLoading || listLoading;
  const {
    createForm,
    setCreateForm,
    createSheetOpen,
    submittingIngredient,
    setSubmittingIngredient,
    createSheetTranslateY,
    resetCreateSheet,
    openCreateSheet,
  } = useIngredientCreateSheet();

  const ingredientStatusMap = useIngredientStatusMap(pantryEntries, entries);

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

  const handleRemoveEntry = async (entryId: string) => {
    try {
      await deleteEntryMutation.mutateAsync(entryId);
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

      for (const entry of checkedEntries) {
        await deleteEntryMutation.mutateAsync(entry.id);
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
        sheetTranslateY={createSheetTranslateY}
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
        <View style={styles.errorBox}>
          <Text style={styles.errorText}>
            {t.common.errors.requestFailed}
          </Text>
          <Pressable
            onPress={() => void refetchList()}
            style={styles.retryButton}
          >
            <Text style={styles.retryButtonText}>
              {t.common.errors.retry}
            </Text>
          </Pressable>
        </View>
      ) : null}

      <IngredientList
        title={t.shoppingList.sectionTitle}
        items={entries}
        loading={loading}
        emptyText={t.shoppingList.emptyState}
        renderItem={(entry) => {
          const quantityText = formatEntryQuantity(
            entry.quantity,
            entry.unit,
            { qb: t.units.qb, times: t.units.times },
          );
          const noteText = entry.note ? ` · ${entry.note}` : "";
          const expanded = expandedId === entry.id;
          return (
            <View>
              <InventoryEntryRow
                name={entry.ingredient?.name ?? t.common.ingredientFallback}
                meta={`${quantityText}${noteText}`}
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
  errorBox: {
    backgroundColor: colors.white,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.dividerGray,
    padding: 12,
    marginBottom: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  errorText: {
    fontSize: 14,
    fontWeight: "600",
    color: colors.errorRed,
    flex: 1,
    marginRight: 12,
  },
  retryButton: {
    backgroundColor: colors.vividOrange,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  retryButtonText: {
    fontSize: 14,
    fontWeight: "700",
    color: colors.white,
  },
});
