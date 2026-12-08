import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Pressable, Text, View } from "react-native";

import type { Ingredient } from "../apis/ingredients";
import type { PantryEntry } from "../apis/pantry";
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
import ScreenHeader from "../components/ScreenHeader";
import StapleEditor, { type StapleSettings } from "../components/StapleEditor";
import {
  useIngredientsQuery,
  useUpdateIngredient,
} from "../hooks/queries/useIngredients";
import {
  pantryKeys,
  useCreatePantryEntry,
  useDeletePantryEntry,
  usePantryQuery,
  useUpdatePantryEntry,
} from "../hooks/queries/usePantry";
import {
  useAddShoppingListEntry,
  useCurrentShoppingListQuery,
} from "../hooks/queries/useShoppingLists";
import { useIngredientCreateSheet } from "../hooks/useIngredientCreateSheet";
import { useIngredientStatusMap } from "../hooks/useIngredientStatusMap";
import { useQuickAddIngredient } from "../hooks/useQuickAddIngredient";
import type { TranslationDictionary } from "../i18n";
import { showApiError, showSuccess } from "../lib/toast";
import { formatEntryQuantity, quantityStep } from "../lib/units";
import { makeStyles, useTheme } from "../theme/ThemeProvider";
import { radius, size, space, text } from "../theme/tokens";

export default function PantryScreen({ t }: { t: TranslationDictionary }) {
  const styles = useStyles();
  const { color } = useTheme();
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
  // The row sheet: its action list, or one of its editors.
  const [sheet, setSheet] = useState<{
    entryId: string;
    mode: "menu" | "amount" | "staple";
  } | null>(null);
  const [stapleLowIngredient, setStapleLowIngredient] =
    useState<Ingredient | null>(null);
  const {
    createForm,
    setCreateForm,
    createSheetOpen,
    submittingIngredient,
    setSubmittingIngredient,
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
    } catch {
      // Reported by the global mutation toast (lib/queryClient.ts).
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

  // One stepper request per row at a time: a tap made while the last one is
  // in flight would compute from the old amount and be lost.
  const [steppingIds, setSteppingIds] = useState<ReadonlySet<string>>(
    () => new Set(),
  );

  const handleAdjustQuantity = async (
    entry: PantryEntry,
    direction: 1 | -1,
  ) => {
    if (entry.quantity == null || steppingIds.has(entry.id)) return;
    setSteppingIds((current) => new Set(current).add(entry.id));
    const delta = direction * quantityStep(entry.unit);
    try {
      // Rounded so 0.5 kg steps don't drift into float noise.
      const nextQuantity = Math.round((entry.quantity + delta) * 1000) / 1000;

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
    } catch {
      // Reported by the global mutation toast (lib/queryClient.ts).
    } finally {
      setSteppingIds((current) => {
        const next = new Set(current);
        next.delete(entry.id);
        return next;
      });
    }
  };

  const sheetEntry = sheet
    ? (entries.find((entry) => entry.id === sheet.entryId) ?? null)
    : null;

  const quantityTextFor = (entry: PantryEntry) =>
    formatEntryQuantity(entry.quantity, entry.unit, {
      qb: t.units.qb,
      times: t.units.times,
    });

  const handleSaveAmount = async (entry: PantryEntry, amount: EntryAmount) => {
    try {
      await updatePantryEntryMutation.mutateAsync({
        id: entry.id,
        payload: amount,
      });
      setSheet(null);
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
    } catch {
      // Reported by the global mutation toast (lib/queryClient.ts).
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
      setSheet(null);
    } catch (error) {
      // useUpdateIngredient opts out of the global toast.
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
    } catch {
      // Reported by the global mutation toast (lib/queryClient.ts).
    }
  };

  const handleRemoveEntry = async (entryId: string) => {
    setSheet(null);
    // Explicit removal is a deliberate action, not "running low" — no nudge.
    try {
      await deletePantryEntryMutation.mutateAsync(entryId);
    } catch {
      // Reported by the global mutation toast (lib/queryClient.ts).
    }
  };

  return (
    <View style={styles.container}>
      <ScreenHeader title={t.screenTitles.pantry} />
      <View style={styles.body}>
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
            const name = entry.ingredient?.name ?? t.common.ingredientFallback;
            const quantityText = quantityTextFor(entry);
            const categoryText =
              entry.ingredient?.categoryRef?.name ??
              entry.ingredient?.category ??
              t.common.uncategorized;
            const meta = [
              categoryText,
              entry.ingredient?.isStaple ? t.pantry.staple : null,
              entry.note,
            ]
              .filter(Boolean)
              .join(" · ");
            return (
              <InventoryEntryRow
                name={name}
                meta={meta}
                onPress={() => setSheet({ entryId: entry.id, mode: "menu" })}
                actionsLabel={t.common.rowActions.replace("{name}", name)}
                trailing={
                  entry.quantity != null ? (
                    <View style={styles.stepper}>
                      <Pressable
                        onPress={() => handleAdjustQuantity(entry, -1)}
                        disabled={steppingIds.has(entry.id)}
                        accessibilityRole="button"
                        accessibilityLabel={`− ${name}`}
                        style={styles.stepperButton}
                      >
                        <MaterialCommunityIcons
                          name="minus"
                          size={18}
                          color={color.ink}
                        />
                      </Pressable>
                      <Pressable
                        onPress={() =>
                          setSheet({ entryId: entry.id, mode: "amount" })
                        }
                        accessibilityRole="button"
                        accessibilityLabel={`${t.common.editAmount}: ${quantityText}`}
                      >
                        <Text style={styles.stepperValue}>{quantityText}</Text>
                      </Pressable>
                      <Pressable
                        onPress={() => handleAdjustQuantity(entry, 1)}
                        disabled={steppingIds.has(entry.id)}
                        accessibilityRole="button"
                        accessibilityLabel={`+ ${name}`}
                        style={styles.stepperButton}
                      >
                        <MaterialCommunityIcons
                          name="plus"
                          size={18}
                          color={color.ink}
                        />
                      </Pressable>
                    </View>
                  ) : (
                    <Pressable
                      onPress={() =>
                        setSheet({ entryId: entry.id, mode: "amount" })
                      }
                      accessibilityRole="button"
                      hitSlop={space.sm}
                      style={styles.untrackedChip}
                    >
                      <Text style={styles.untrackedChipText}>
                        {t.units.untracked}
                      </Text>
                    </Pressable>
                  )
                }
              />
            );
          }}
        />

        {sheetEntry ? (
          <EntrySheet
            visible
            title={sheetEntry.ingredient?.name ?? t.common.ingredientFallback}
            subtitle={
              sheetEntry.quantity != null
                ? quantityTextFor(sheetEntry)
                : t.units.untracked
            }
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
              ...(sheetEntry.ingredient
                ? [
                    {
                      key: "staple",
                      label: t.pantry.stapleSettings,
                      icon: "pin" as const,
                      onPress: () =>
                        setSheet({ entryId: sheetEntry.id, mode: "staple" }),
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
                saving={updatePantryEntryMutation.isPending}
                onSave={(amount) => handleSaveAmount(sheetEntry, amount)}
                onCancel={() =>
                  setSheet({ entryId: sheetEntry.id, mode: "menu" })
                }
              />
            ) : sheet?.mode === "staple" && sheetEntry.ingredient ? (
              <StapleEditor
                t={t}
                initial={{
                  isStaple: sheetEntry.ingredient.isStaple ?? false,
                  stapleFloorQty: sheetEntry.ingredient.stapleFloorQty ?? null,
                  stapleFloorUnit:
                    sheetEntry.ingredient.stapleFloorUnit ?? null,
                }}
                saving={updateIngredientMutation.isPending}
                onSave={(settings) => handleSaveStaple(sheetEntry, settings)}
                onCancel={() =>
                  setSheet({ entryId: sheetEntry.id, mode: "menu" })
                }
              />
            ) : null}
          </EntrySheet>
        ) : null}

        <ConfirmDialog
          visible={stapleLowIngredient !== null}
          message={
            stapleLowIngredient
              ? t.pantry.stapleLow.replace("{name}", stapleLowIngredient.name)
              : ""
          }
          cancelLabel={t.common.cancel}
          confirmLabel={t.pantry.addToShopping}
          onCancel={() => setStapleLowIngredient(null)}
          onConfirm={handleConfirmStapleAdd}
        />
      </View>
    </View>
  );
}

const useStyles = makeStyles((color) => ({
  container: {
    flex: 1,
    backgroundColor: color.ground,
    paddingBottom: 16,
  },
  body: {
    flex: 1,
    paddingHorizontal: space.lg,
    paddingTop: space.md,
  },
  stepper: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: size.border,
    borderColor: color.controlBorder,
    borderRadius: radius.sm,
  },
  stepperButton: {
    width: size.touch,
    height: size.touch,
    alignItems: "center",
    justifyContent: "center",
  },
  stepperValue: {
    ...text.label,
    color: color.ink,
    minWidth: 44,
    textAlign: "center",
    paddingVertical: 8,
  },
  untrackedChip: {
    borderWidth: size.border,
    borderColor: color.controlBorder,
    borderRadius: radius.sm,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  untrackedChipText: {
    ...text.label,
    color: color.ink,
  },
}));
