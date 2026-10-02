import { MaterialIcons } from "@expo/vector-icons";
import { useEffect, useMemo, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import {
  createIngredient,
  getIngredients,
  type Ingredient,
} from "../apis/ingredients";
import {
  createPantryEntry,
  deletePantryEntry,
  getPantry,
  type PantryEntry,
} from "../apis/pantry";
import {
  addIngredientToShoppingList,
  getShoppingLists,
  type ShoppingListEntry,
} from "../apis/shoppingLists";
import { updatePantryEntry } from "../apis/pantry";
import IngredientList from "../components/IngredientList";
import IngredientModal from "../components/IngredientModal";
import IngredientStatusIcon from "../components/IngredientStatusIcon";
import IngredientTypeahead from "../components/IngredientTypeahead";
import InventoryEntryRow from "../components/InventoryEntryRow";
import { useIngredientCreateSheet } from "../hooks/useIngredientCreateSheet";
import { useIngredientStatusMap } from "../hooks/useIngredientStatusMap";
import { normalizeName } from "../lib/normalizeName";
import { type TranslationDictionary } from "../i18n";
import {
  normalizeIngredientPayload,
} from "../lib/ingredientForm";
import { colors } from "../theme/colors";

export default function PantryScreen({ t }: { t: TranslationDictionary }) {
  const [ingredients, setIngredients] = useState<Ingredient[]>([]);
  const [entries, setEntries] = useState<PantryEntry[]>([]);
  const [shoppingListEntries, setShoppingListEntries] = useState<
    ShoppingListEntry[]
  >([]);
  const [shoppingListId, setShoppingListId] = useState<string | null>(null);
  const [searchText, setSearchText] = useState("");
  const [loading, setLoading] = useState(true);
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

  const loadPantryData = async () => {
    try {
      setLoading(true);

      const [ingredientData, pantryData, shoppingLists] = await Promise.all([
        getIngredients(),
        getPantry(),
        getShoppingLists(),
      ]);

      setIngredients(ingredientData);
      setEntries(pantryData);
      setShoppingListId(shoppingLists[0]?.id ?? null);
      setShoppingListEntries(shoppingLists[0]?.entries ?? []);
    } catch (error) {
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadPantryData();
  }, []);

  const ingredientStatusMap = useIngredientStatusMap(
    entries,
    shoppingListEntries,
  );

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
    try {
      const createdEntry = await createPantryEntry({
        ingredientId: ingredient.id,
        quantity: 1,
      });

      setEntries((currentEntries) => [createdEntry, ...currentEntries]);
      setSearchText("");
    } catch (error) {
      console.error(error);
    }
  };

  const handleAdjustQuantity = async (
    entryId: string,
    nextQuantity: number,
  ) => {
    try {
      const normalizedQuantity = Math.max(1, nextQuantity);

      if (normalizedQuantity === 1 && nextQuantity <= 0) {
        await deletePantryEntry(entryId);
        setEntries((currentEntries) =>
          currentEntries.filter((entry) => entry.id !== entryId),
        );
        return;
      }

      const updatedEntry = await updatePantryEntry(entryId, {
        quantity: normalizedQuantity,
      });

      setEntries((currentEntries) =>
        currentEntries.map((entry) =>
          entry.id === entryId
            ? { ...entry, quantity: updatedEntry.quantity }
            : entry,
        ),
      );
    } catch (error) {
      console.error(error);
    }
  };

  const handleRemoveEntry = async (entryId: string) => {
    try {
      await deletePantryEntry(entryId);
      setEntries((currentEntries) =>
        currentEntries.filter((entry) => entry.id !== entryId),
      );
    } catch (error) {
      console.error(error);
    }
  };

  const handleQuickAddToShoppingList = async (ingredientId: string) => {
    if (!shoppingListId) return;
    try {
      const createdEntry = await addIngredientToShoppingList({
        shoppingListId,
        ingredientId,
        quantity: 1,
      });
      setShoppingListEntries((current) => [createdEntry, ...current]);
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
        title={t.pantry.sectionTitle}
        items={entries}
        loading={loading}
        emptyText={t.pantry.emptyState}
        renderItem={(entry) => (
          <InventoryEntryRow
            name={entry.ingredient?.name ?? t.common.ingredientFallback}
            meta={entry.ingredient?.category}
            metaFallback={t.common.uncategorized}
            onRemove={() => handleRemoveEntry(entry.id)}
            trailing={
              <IngredientStatusIcon
                status={
                  ingredientStatusMap[entry.ingredientId] ?? {
                    inPantry: true,
                    inShoppingList: false,
                  }
                }
                onAddToShoppingList={() =>
                  handleQuickAddToShoppingList(entry.ingredientId)
                }
              />
            }
            leading={
              <View style={styles.quantityControls}>
                <Pressable
                  onPress={() =>
                    handleAdjustQuantity(entry.id, entry.quantity - 1)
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
                <Text style={styles.quantityValue}>{entry.quantity}</Text>
                <Pressable
                  onPress={() =>
                    handleAdjustQuantity(entry.id, entry.quantity + 1)
                  }
                  hitSlop={8}
                  style={styles.quantityButton}
                >
                  <MaterialIcons name="add" size={16} color={colors.darkNavy} />
                </Pressable>
              </View>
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
});
