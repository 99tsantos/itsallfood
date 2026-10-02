import { useCallback, useMemo, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useFocusEffect } from "expo-router";

import {
  createIngredient,
  getIngredients,
  type Ingredient,
} from "../apis/ingredients";
import {
  createPantryEntry,
  getPantry,
  updatePantryEntry,
  type PantryEntry,
} from "../apis/pantry";
import {
  addIngredientToShoppingList,
  createShoppingList,
  deleteShoppingListEntry,
  getShoppingLists,
  updateShoppingListEntry,
  type ShoppingListEntry,
} from "../apis/shoppingLists";
import IngredientList from "../components/IngredientList";
import IngredientModal from "../components/IngredientModal";
import IngredientTypeahead from "../components/IngredientTypeahead";
import InventoryEntryRow from "../components/InventoryEntryRow";
import { useIngredientCreateSheet } from "../hooks/useIngredientCreateSheet";
import { useIngredientStatusMap } from "../hooks/useIngredientStatusMap";
import { normalizeName } from "../lib/normalizeName";
import type { TranslationDictionary } from "../i18n";
import { normalizeIngredientPayload } from "../lib/ingredientForm";
import { colors } from "../theme/colors";

export default function ShoppingListScreen({
  t,
}: {
  t: TranslationDictionary;
}) {
  const [ingredients, setIngredients] = useState<Ingredient[]>([]);
  const [entries, setEntries] = useState<ShoppingListEntry[]>([]);
  const [pantryEntries, setPantryEntries] = useState<PantryEntry[]>([]);
  const [shoppingListId, setShoppingListId] = useState<string | null>(null);
  const [searchText, setSearchText] = useState("");
  const [loading, setLoading] = useState(true);
  const [finishing, setFinishing] = useState(false);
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

  const loadShoppingListData = useCallback(async () => {
    try {
      setLoading(true);

      const [ingredientData, shoppingLists, pantryData] = await Promise.all([
        getIngredients(),
        getShoppingLists(),
        getPantry(),
      ]);

      setIngredients(ingredientData);
      setPantryEntries(pantryData);

      const existingList = shoppingLists[0];
      const currentList =
        existingList ??
        (await createShoppingList({ name: t.shoppingList.defaultName }));

      setShoppingListId(currentList.id);
      setEntries(currentList.entries ?? []);
    } catch (error) {
      console.error(error);
    } finally {
      setLoading(false);
    }
  }, [t]);

  useFocusEffect(
    useCallback(() => {
      void loadShoppingListData();
    }, [loadShoppingListData]),
  );

  const ingredientStatusMap = useIngredientStatusMap(pantryEntries, entries);

  const knownIngredientIds = useMemo(
    () => new Set(entries.map((entry) => entry.ingredientId)),
    [entries],
  );

  const handleSubmitCreateIngredient = async () => {
    if (!createForm.name.trim()) {
      return;
    }

    setSubmittingIngredient(true);

    try {
      const payload = normalizeIngredientPayload(createForm);
      const createdIngredient = await createIngredient(payload);
      setIngredients((currentIngredients) => [
        createdIngredient,
        ...currentIngredients.filter(
          (ingredient) => ingredient.id !== createdIngredient.id,
        ),
      ]);
      setSearchText("");
      resetCreateSheet();
      await handleAddIngredient(createdIngredient);
    } catch (error) {
      const existingIngredient = ingredients.find(
        (ingredient) =>
          normalizeName(ingredient.name) ===
          normalizeName(createForm.name),
      );

      if (existingIngredient) {
        setSearchText("");
        resetCreateSheet();
        await handleAddIngredient(existingIngredient);
        return;
      }

      console.error(error);
    } finally {
      setSubmittingIngredient(false);
    }
  };

  const handleAddIngredient = async (ingredient: Ingredient) => {
    if (!shoppingListId) {
      return;
    }

    try {
      const createdEntry = await addIngredientToShoppingList({
        shoppingListId,
        ingredientId: ingredient.id,
        quantity: 1,
      });

      setEntries((currentEntries) => [createdEntry, ...currentEntries]);
      setSearchText("");
    } catch (error) {
      console.error(error);
    }
  };

  const handleToggleChecked = async (entryId: string, checked: boolean) => {
    try {
      const updatedEntry = await updateShoppingListEntry(entryId, {
        checked: !checked,
      });

      setEntries((currentEntries) =>
        currentEntries.map((entry) =>
          entry.id === entryId
            ? { ...entry, checked: updatedEntry.checked }
            : entry,
        ),
      );
    } catch (error) {
      console.error(error);
    }
  };

  const handleRemoveEntry = async (entryId: string) => {
    try {
      await deleteShoppingListEntry(entryId);
      setEntries((currentEntries) =>
        currentEntries.filter((entry) => entry.id !== entryId),
      );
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
        await deleteShoppingListEntry(entry.id);
      }

      setPantryEntries(nextPantry);
      setEntries((currentEntries) =>
        currentEntries.filter((entry) => !entry.checked),
      );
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
