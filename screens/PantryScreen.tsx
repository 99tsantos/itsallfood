import { MaterialIcons } from "@expo/vector-icons";
import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { type Ingredient } from "../apis/ingredients";
import { type ShoppingListEntry } from "../apis/shoppingLists";
import {
  useCreatePantryEntry,
  useDeletePantryEntry,
  usePantryQuery,
  useUpdatePantryEntry,
} from "../hooks/queries/usePantry";
import { useIngredientsQuery } from "../hooks/queries/useIngredients";
import { useShoppingListsQuery } from "../hooks/queries/useShoppingLists";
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
import { type TranslationDictionary } from "../i18n";
import { colors } from "../theme/colors";

export default function PantryScreen({ t }: { t: TranslationDictionary }) {
  const { data: ingredients = [], isLoading: ingredientsLoading } =
    useIngredientsQuery();
  const { data: entries = [], isLoading: pantryLoading } = usePantryQuery();
  const { data: shoppingLists = [], isLoading: listsLoading } =
    useShoppingListsQuery();
  const shoppingListEntries: ShoppingListEntry[] =
    shoppingLists[0]?.entries ?? [];
  const loading = ingredientsLoading || pantryLoading || listsLoading;
  const createPantryEntryMutation = useCreatePantryEntry();
  const updatePantryEntryMutation = useUpdatePantryEntry();
  const deletePantryEntryMutation = useDeletePantryEntry();
  const [searchText, setSearchText] = useState("");
  const [expandedId, setExpandedId] = useState<string | null>(null);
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

  const handleAdjustQuantity = async (
    entryId: string,
    currentQuantity: number | null,
    delta: number,
  ) => {
    if (currentQuantity == null) return;
    try {
      const nextQuantity = currentQuantity + delta;

      if (nextQuantity <= 0) {
        await deletePantryEntryMutation.mutateAsync(entryId);
        return;
      }

      await updatePantryEntryMutation.mutateAsync({
        id: entryId,
        payload: { quantity: nextQuantity },
      });
    } catch (error) {
      console.error(error);
    }
  };

  const handleSaveAmount = async (entryId: string, amount: EntryAmount) => {
    try {
      await updatePantryEntryMutation.mutateAsync({
        id: entryId,
        payload: amount,
      });
      setExpandedId(null);
    } catch (error) {
      console.error(error);
    }
  };

  const handleRemoveEntry = async (entryId: string) => {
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
                        onPress={() =>
                          handleAdjustQuantity(entry.id, entry.quantity, -1)
                        }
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
                        onPress={() =>
                          handleAdjustQuantity(entry.id, entry.quantity, 1)
                        }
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
                <EntryAmountEditor
                  t={t}
                  initial={{
                    quantity: entry.quantity ?? null,
                    unit: entry.unit ?? null,
                    note: entry.note ?? null,
                  }}
                  saving={updatePantryEntryMutation.isPending}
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
