import { MaterialIcons } from "@expo/vector-icons";
import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useQueryClient } from "@tanstack/react-query";

import { type Ingredient } from "../apis/ingredients";
import { type PantryEntry } from "../apis/pantry";
import {
  pantryKeys,
  useCreatePantryEntry,
  useDeletePantryEntry,
  usePantryQuery,
  useUpdatePantryEntry,
} from "../hooks/queries/usePantry";
import {
  useIngredientsQuery,
  useUpdateIngredient,
} from "../hooks/queries/useIngredients";
import {
  useAddShoppingListEntry,
  useCurrentShoppingListQuery,
} from "../hooks/queries/useShoppingLists";
import ConfirmDialog from "../components/ConfirmDialog";
import ErrorState from "../components/ErrorState";
import IngredientList from "../components/IngredientList";
import IngredientModal from "../components/IngredientModal";
import IngredientTypeahead from "../components/IngredientTypeahead";
import InventoryEntryRow from "../components/InventoryEntryRow";
import EntryAmountEditor, {
  type EntryAmount,
} from "../components/EntryAmountEditor";
import StapleEditor, {
  type StapleSettings,
} from "../components/StapleEditor";
import { useIngredientCreateSheet } from "../hooks/useIngredientCreateSheet";
import { useIngredientStatusMap } from "../hooks/useIngredientStatusMap";
import { useQuickAddIngredient } from "../hooks/useQuickAddIngredient";
import { formatEntryQuantity } from "../lib/units";
import { showApiError, showSuccess } from "../lib/toast";
import { type TranslationDictionary } from "../i18n";
import { colors } from "../theme/colors";

export default function PantryScreen({ t }: { t: TranslationDictionary }) {
  const queryClient = useQueryClient();
  const {
    data: ingredients = [],
    isLoading: ingredientsLoading,
    isError: ingredientsError,
    refetch: refetchIngredients,
  } = useIngredientsQuery();
  const {
    data: entries = [],
    isLoading: pantryLoading,
    isError: pantryError,
    refetch: refetchPantry,
  } = usePantryQuery();
  const {
    data: currentList,
    isLoading: listLoading,
    isError: listError,
    refetch: refetchList,
  } = useCurrentShoppingListQuery(t.shoppingList.defaultName);
  const shoppingListId = currentList?.id ?? null;
  const shoppingListEntries = currentList?.entries ?? [];
  const loading = ingredientsLoading || pantryLoading || listLoading;
  const hasError = ingredientsError || pantryError || listError;
  const retryAll = () => {
    void refetchIngredients();
    void refetchPantry();
    void refetchList();
  };
  const createPantryEntryMutation = useCreatePantryEntry();
  const updatePantryEntryMutation = useUpdatePantryEntry();
  const deletePantryEntryMutation = useDeletePantryEntry();
  const updateIngredientMutation = useUpdateIngredient();
  const addShoppingEntryMutation = useAddShoppingListEntry();
  const [searchText, setSearchText] = useState("");
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [stapleLowIngredient, setStapleLowIngredient] =
    useState<Ingredient | null>(null);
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

  const ingredientStatusMap = useIngredientStatusMap(
    entries,
    shoppingListEntries,
  );

  const handleAddIngredient = async (ingredient: Ingredient) => {
    try {
      await createPantryEntryMutation.mutateAsync({
        ingredientId: ingredient.id,
      });

      setSearchText("");
    } catch (error) {
      console.error(error);
    }
  };

  const { handleSubmitCreateIngredient } = useQuickAddIngredient({
    ingredients,
    createForm,
    setSubmitting: setSubmittingIngredient,
    resetCreateSheet,
    setSearchText,
    onAddToInventory: handleAddIngredient,
  });

  /**
   * Soft rebuy nudge for a staple: prompt to add it to the shopping list once a
   * quantity decrease leaves it out or below its floor. Presence-only row (pack
   * sizes are unknowable) and never a block.
   */
  const maybeNudgeStaple = (
    ingredient: Ingredient | null | undefined,
    unit: string | null,
    nextQuantity: number,
  ) => {
    if (!ingredient?.isStaple) return;
    if (ingredientStatusMap[ingredient.id]?.inShoppingList) return;

    const floorQty = ingredient.stapleFloorQty ?? null;
    const floorUnit = ingredient.stapleFloorUnit ?? null;

    let isLow = false;
    if (nextQuantity <= 0) {
      isLow = true;
    } else if (floorQty != null) {
      // No unit conversion: only compare when the units match exactly.
      const unitMatches = floorUnit == null ? unit == null : unit === floorUnit;
      if (unitMatches) {
        isLow = nextQuantity < floorQty;
      }
    }

    if (isLow) {
      setStapleLowIngredient(ingredient);
    }
  };

  const handleAdjustQuantity = async (entry: PantryEntry, delta: number) => {
    if (entry.quantity == null) return;
    try {
      const nextQuantity = entry.quantity + delta;

      if (nextQuantity <= 0) {
        await deletePantryEntryMutation.mutateAsync(entry.id);
        if (delta < 0) {
          maybeNudgeStaple(entry.ingredient, entry.unit ?? null, nextQuantity);
        }
        return;
      }

      await updatePantryEntryMutation.mutateAsync({
        id: entry.id,
        payload: { quantity: nextQuantity },
      });
      if (delta < 0) {
        maybeNudgeStaple(entry.ingredient, entry.unit ?? null, nextQuantity);
      }
    } catch (error) {
      console.error(error);
    }
  };

  const handleSaveAmount = async (entry: PantryEntry, amount: EntryAmount) => {
    try {
      await updatePantryEntryMutation.mutateAsync({
        id: entry.id,
        payload: amount,
      });
      setExpandedId(null);
      // Only a decrease can leave a staple low — ignore increases/untracked.
      if (
        amount.quantity != null &&
        entry.quantity != null &&
        amount.quantity < entry.quantity
      ) {
        maybeNudgeStaple(
          entry.ingredient,
          amount.unit ?? null,
          amount.quantity,
        );
      }
    } catch (error) {
      console.error(error);
    }
  };

  const handleSaveStaple = async (
    entry: PantryEntry,
    settings: StapleSettings,
  ) => {
    try {
      await updateIngredientMutation.mutateAsync({
        id: entry.ingredientId,
        payload: {
          isStaple: settings.isStaple,
          stapleFloorQty: settings.stapleFloorQty,
          stapleFloorUnit: settings.stapleFloorUnit,
        },
      });
      // Pantry rows embed the ingredient payload, so refresh them too.
      void queryClient.invalidateQueries({ queryKey: pantryKeys.all });
      setExpandedId(null);
    } catch (error) {
      console.error(error);
      showApiError(error, t.common.errors.requestFailed);
    }
  };

  const handleConfirmStapleAdd = async () => {
    const ingredient = stapleLowIngredient;
    setStapleLowIngredient(null);
    if (!ingredient || !shoppingListId) return;

    try {
      await addShoppingEntryMutation.mutateAsync({
        shoppingListId,
        ingredientId: ingredient.id,
      });
      showSuccess(t.shoppingList.addedToast);
    } catch (error) {
      console.error(error);
      showApiError(error, t.common.errors.requestFailed);
    }
  };

  const handleRemoveEntry = async (entryId: string) => {
    // Explicit removal is a deliberate action, not "running low" — no nudge.
    try {
      await deletePantryEntryMutation.mutateAsync(entryId);
    } catch (error) {
      console.error(error);
    }
  };

  return (
    <View style={styles.container}>
      <Text style={styles.title}>{t.screenTitles.pantry}</Text>

      <IngredientTypeahead
        t={t}
        ingredients={ingredients}
        value={searchText}
        onChangeText={setSearchText}
        onCreate={openCreateSheet}
        context="pantry"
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

      {hasError && !loading ? (
        <ErrorState
          message={t.common.errors.requestFailed}
          retryLabel={t.common.errors.retry}
          onRetry={retryAll}
        />
      ) : null}

      <IngredientList
        title={t.pantry.sectionTitle}
        items={entries}
        loading={loading}
        emptyText={t.pantry.emptyState}
        renderItem={(entry) => {
          const quantityText = formatEntryQuantity(
            entry.quantity,
            entry.unit,
            { qb: t.units.qb, times: t.units.times },
          );
          const categoryText =
            entry.ingredient?.categoryRef?.name ??
            entry.ingredient?.category ??
            t.common.uncategorized;
          const noteText = entry.note ? ` · ${entry.note}` : "";
          const expanded = expandedId === entry.id;
          return (
            <View>
              <InventoryEntryRow
                name={entry.ingredient?.name ?? t.common.ingredientFallback}
                meta={`${quantityText} · ${categoryText}${noteText}`}
                onRemove={() => handleRemoveEntry(entry.id)}
                leading={
                  entry.quantity != null ? (
                    <View style={styles.quantityControls}>
                      <Pressable
                        onPress={() => handleAdjustQuantity(entry, -1)}
                        hitSlop={8}
                        style={styles.quantityButton}
                      >
                        <MaterialIcons
                          name="remove"
                          size={16}
                          color={colors.darkNavy}
                        />
                      </Pressable>
                      <Text style={styles.quantityValue}>
                        {quantityText}
                      </Text>
                      <Pressable
                        onPress={() => handleAdjustQuantity(entry, 1)}
                        hitSlop={8}
                        style={styles.quantityButton}
                      >
                        <MaterialIcons
                          name="add"
                          size={16}
                          color={colors.darkNavy}
                        />
                      </Pressable>
                    </View>
                  ) : (
                    <Pressable
                      onPress={() =>
                        setExpandedId(expanded ? null : entry.id)
                      }
                      style={styles.haveBadge}
                    >
                      <Text style={styles.haveBadgeText}>
                        {t.units.untracked}
                      </Text>
                    </Pressable>
                  )
                }
              />
              <Pressable
                onPress={() => setExpandedId(expanded ? null : entry.id)}
                style={styles.editToggle}
              >
                <Text style={styles.editToggleText}>
                  {entry.quantity != null ? quantityText : t.units.untracked}
                  {" · "}
                  {expanded ? "−" : "+"}
                </Text>
              </Pressable>
              {expanded ? (
                <>
                  <EntryAmountEditor
                    t={t}
                    initial={{
                      quantity: entry.quantity ?? null,
                      unit: entry.unit ?? null,
                      note: entry.note ?? null,
                    }}
                    saving={updatePantryEntryMutation.isPending}
                    onSave={(amount) => handleSaveAmount(entry, amount)}
                    onCancel={() => setExpandedId(null)}
                  />
                  {entry.ingredient ? (
                    <StapleEditor
                      t={t}
                      initial={{
                        isStaple: entry.ingredient.isStaple ?? false,
                        stapleFloorQty: entry.ingredient.stapleFloorQty ?? null,
                        stapleFloorUnit:
                          entry.ingredient.stapleFloorUnit ?? null,
                      }}
                      saving={updateIngredientMutation.isPending}
                      onSave={(settings) => handleSaveStaple(entry, settings)}
                      onCancel={() => setExpandedId(null)}
                    />
                  ) : null}
                </>
              ) : null}
            </View>
          );
        }}
      />

      <ConfirmDialog
        visible={stapleLowIngredient !== null}
        message={
          stapleLowIngredient
            ? t.pantry.stapleLow.replace(
                "{name}",
                stapleLowIngredient.name,
              )
            : ""
        }
        cancelLabel={t.common.cancel}
        confirmLabel={t.pantry.addToShopping}
        onCancel={() => setStapleLowIngredient(null)}
        onConfirm={handleConfirmStapleAdd}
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
    marginBottom: 16,
  },
  quantityControls: {
    flexDirection: "row",
    alignItems: "center",
    marginRight: 12,
    backgroundColor: colors.white,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.dividerGray,
    paddingHorizontal: 6,
    paddingVertical: 4,
  },
  quantityButton: {
    width: 24,
    height: 24,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
  },
  quantityValue: {
    minWidth: 20,
    textAlign: "center",
    fontSize: 14,
    fontWeight: "700",
    color: colors.darkNavy,
    marginHorizontal: 6,
  },
  haveBadge: {
    marginRight: 12,
    backgroundColor: colors.white,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.dividerGray,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  haveBadgeText: {
    fontSize: 13,
    fontWeight: "700",
    color: colors.darkNavy,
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
