import { MaterialIcons } from "@expo/vector-icons";
import { useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";

import {
  addIngredientToCart,
  createCart,
  deleteCartIngredient,
  getCart,
  updateCartIngredient,
  type CartEntry,
} from "../apis/cart";
import {
  createIngredient,
  getIngredients,
  type Ingredient,
} from "../apis/ingredients";
import IngredientTypeahead from "../components/IngredientTypeahead";
import { type TranslationDictionary } from "../i18n";
import { colors } from "../theme/colors";

export default function ShoppingListScreen({
  t,
}: {
  t: TranslationDictionary;
}) {
  const [ingredients, setIngredients] = useState<Ingredient[]>([]);
  const [entries, setEntries] = useState<CartEntry[]>([]);
  const [shoppingListId, setShoppingListId] = useState<string | null>(null);
  const [searchText, setSearchText] = useState("");
  const [loading, setLoading] = useState(true);
  const [submittingId, setSubmittingId] = useState<string | null>(null);

  const loadShoppingListData = async () => {
    try {
      setLoading(true);

      const [ingredientData, shoppingLists] = await Promise.all([
        getIngredients(),
        getCart(),
      ]);

      setIngredients(ingredientData);

      const existingList = shoppingLists[0];
      const currentList =
        existingList ??
        (await createCart({ name: t.shoppingList.defaultName }));

      setShoppingListId(currentList.id);
      setEntries(currentList.entries ?? []);
    } catch (error) {
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadShoppingListData();
  }, []);

  const knownIngredientIds = useMemo(
    () => new Set(entries.map((entry) => entry.ingredientId)),
    [entries],
  );

  const handleCreateIngredient = async (
    ingredientName: string,
  ): Promise<Ingredient | null> => {
    const trimmedName = ingredientName.trim();
    if (!trimmedName) {
      return null;
    }

    try {
      return await createIngredient({ name: trimmedName });
    } catch (error) {
      const existingIngredient = ingredients.find(
        (ingredient) =>
          ingredient.name.trim().toLowerCase() === trimmedName.toLowerCase(),
      );

      if (existingIngredient) {
        return existingIngredient;
      }

      throw error;
    }
  };

  const handleAddIngredient = async (ingredient: Ingredient) => {
    if (!shoppingListId) {
      return;
    }

    setSubmittingId(ingredient.id);

    try {
      const createdEntry = await addIngredientToCart({
        shoppingListId,
        ingredientId: ingredient.id,
        quantity: 1,
        checked: false,
      });

      setEntries((currentEntries) => [createdEntry, ...currentEntries]);
      setSearchText("");
    } catch (error) {
      console.error(error);
    } finally {
      setSubmittingId(null);
    }
  };

  const handleToggleChecked = async (entryId: string, checked: boolean) => {
    try {
      const updatedEntry = await updateCartIngredient(entryId, {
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
      await deleteCartIngredient(entryId);
      setEntries((currentEntries) =>
        currentEntries.filter((entry) => entry.id !== entryId),
      );
    } catch (error) {
      console.error(error);
    }
  };

  return (
    <View style={styles.container}>
      <Text style={styles.title}>{t.screenTitles.shoppingList}</Text>

      <IngredientTypeahead
        t={t}
        ingredients={ingredients}
        value={searchText}
        onChangeText={setSearchText}
        onCreate={handleCreateIngredient}
        onSelect={async (ingredient) => {
          if (knownIngredientIds.has(ingredient.id)) {
            return;
          }

          await handleAddIngredient(ingredient);
        }}
        excludeIds={[...knownIngredientIds]}
      />

      <View style={styles.listContainer}>
        <Text style={styles.sectionTitle}>{t.shoppingList.sectionTitle}</Text>

        {loading ? (
          <View style={styles.emptyState}>
            <ActivityIndicator size="small" color={colors.vividOrange} />
          </View>
        ) : entries.length === 0 ? (
          <View style={styles.emptyState}>
            <Text style={styles.emptyText}>{t.shoppingList.emptyState}</Text>
          </View>
        ) : (
          <ScrollView
            contentContainerStyle={styles.listContent}
            showsVerticalScrollIndicator={false}
          >
            {entries.map((entry) => (
              <View key={entry.id} style={styles.listItem}>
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

                <View style={styles.listItemText}>
                  <Text style={styles.listItemName}>
                    {entry.ingredient?.name ?? t.common.ingredientFallback}
                  </Text>
                  <Text style={styles.listItemMeta}>
                    {entry.ingredient?.category || t.common.uncategorized}
                  </Text>
                </View>

                <Pressable
                  onPress={() => handleRemoveEntry(entry.id)}
                  hitSlop={8}
                  style={styles.removeButton}
                >
                  <MaterialIcons
                    name="close"
                    size={18}
                    color={colors.vividOrange}
                  />
                </Pressable>
              </View>
            ))}
          </ScrollView>
        )}
      </View>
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
  listContainer: {
    flex: 1,
    backgroundColor: colors.white,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: colors.dividerGray,
    padding: 14,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: colors.darkNavy,
    marginBottom: 12,
  },
  listContent: {
    gap: 10,
    paddingBottom: 8,
  },
  listItem: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.offWhite,
    borderRadius: 12,
    paddingVertical: 10,
    paddingHorizontal: 12,
  },
  checkButton: {
    width: 22,
    height: 22,
    borderRadius: 11,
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
  listItemText: {
    flex: 1,
  },
  listItemName: {
    fontSize: 15,
    fontWeight: "600",
    color: colors.darkNavy,
  },
  listItemMeta: {
    marginTop: 2,
    fontSize: 12,
    color: colors.mutedGray,
  },
  removeButton: {
    width: 28,
    height: 28,
    borderRadius: 999,
    alignItems: "center",
    justifyContent: "center",
    marginLeft: 8,
  },
  emptyState: {
    paddingVertical: 20,
    alignItems: "center",
    justifyContent: "center",
  },
  emptyText: {
    fontSize: 14,
    color: colors.mutedGray,
  },
  loadingRow: {
    paddingVertical: 10,
    alignItems: "center",
  },
});
