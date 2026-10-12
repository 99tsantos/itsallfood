import { useEffect, useMemo, useState } from "react";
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
  useCreateShoppingList,
  useDeleteShoppingListEntry,
  useShoppingListsQuery,
  useUpdateShoppingListEntry,
} from "../hooks/queries/useShoppingLists";
import IngredientList from "../components/IngredientList";
import IngredientModal from "../components/IngredientModal";
import IngredientTypeahead from "../components/IngredientTypeahead";
import InventoryEntryRow from "../components/InventoryEntryRow";
import { useIngredientCreateSheet } from "../hooks/useIngredientCreateSheet";
import { useIngredientStatusMap } from "../hooks/useIngredientStatusMap";
import { useQuickAddIngredient } from "../hooks/useQuickAddIngredient";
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
  const { data: shoppingLists = [], isLoading: listsLoading } =
    useShoppingListsQuery();
  const shoppingListId = shoppingLists[0]?.id ?? null;
  const entries: ShoppingListEntry[] = shoppingLists[0]?.entries ?? [];
  const [searchText, setSearchText] = useState("");
  const [finishing, setFinishing] = useState(false);
  const createShoppingListMutation = useCreateShoppingList();
  const addEntryMutation = useAddShoppingListEntry();
  const updateEntryMutation = useUpdateShoppingListEntry();
  const deleteEntryMutation = useDeleteShoppingListEntry();
  const loading = ingredientsLoading || listsLoading;

  useEffect(() => {
    if (listsLoading || shoppingLists.length > 0) {
      return;
    }
    void createShoppingListMutation.mutateAsync({
      name: t.shoppingList.defaultName,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [listsLoading, t.shoppingList.defaultName]);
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

  const knownIngredientIds = useMemo(
    () => new Set(entries.map((entry) => entry.ingredientId)),
    [entries],
  );

  const handleAddIngredient = async (ingredient: Ingredient) => {
    try {
      let listId = shoppingListId;
      if (!listId) {
        const createdList = await createShoppingListMutation.mutateAsync({
          name: t.shoppingList.defaultName,
        });
        listId = createdList.id;
      }

      await addEntryMutation.mutateAsync({
        shoppingListId: listId,
        ingredientId: ingredient.id,
        quantity: 1,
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

  const handleToggleChecked = async (entryId: string, checked: boolean) => {
    try {
      await updateEntryMutation.mutateAsync({
        id: entryId,
        payload: { checked: !checked },
      });
    } catch (error) {
      console.error(error);
    }
  };

  const handleRemoveEntry = async (entryId: string) => {
    try {
      await deleteEntryMutation.mutateAsync(entryId);
    } catch (error) {
      console.error(error);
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
        const quantity = entry.quantity ?? 1;
        const existingIndex = nextPantry.findIndex(
          (pantryEntry) => pantryEntry.ingredientId === entry.ingredientId,
        );

        if (existingIndex >= 0) {
          const updatedEntry = await updatePantryEntry(
            nextPantry[existingIndex].id,
            { quantity: nextPantry[existingIndex].quantity + quantity },
          );
          nextPantry[existingIndex] = updatedEntry;
        } else {
          const createdEntry = await createPantryEntry({
            ingredientId: entry.ingredientId,
            quantity,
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
        onSelect={async (ingredient) => {
          if (knownIngredientIds.has(ingredient.id)) {
            return;
          }

          await handleAddIngredient(ingredient);
        }}
        excludeIds={[...knownIngredientIds]}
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
        title={t.shoppingList.sectionTitle}
        items={entries}
        loading={loading}
        emptyText={t.shoppingList.emptyState}
        renderItem={(entry) => (
          <InventoryEntryRow
            name={entry.ingredient?.name ?? t.common.ingredientFallback}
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
        )}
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
});
