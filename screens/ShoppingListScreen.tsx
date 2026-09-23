import { useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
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
import { getIngredients, type Ingredient } from "../apis/ingredients";
import { type TranslationDictionary } from "../i18n";
import { colors } from "../theme/colors";

const DEFAULT_SHOPPING_LIST_NAME = "Shopping list";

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
        (await createCart({ name: DEFAULT_SHOPPING_LIST_NAME }));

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

  const filteredIngredients = useMemo(() => {
    const normalizedQuery = searchText.trim().toLowerCase();
    const baseIngredients = normalizedQuery
      ? ingredients.filter((ingredient) =>
          ingredient.name.toLowerCase().includes(normalizedQuery),
        )
      : ingredients;

    return baseIngredients
      .filter((ingredient) => !knownIngredientIds.has(ingredient.id))
      .slice(0, 10);
  }, [ingredients, knownIngredientIds, searchText]);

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

      <View style={styles.searchCard}>
        <TextInput
          value={searchText}
          onChangeText={setSearchText}
          placeholder="Search ingredients..."
          placeholderTextColor={colors.darkNavyPlaceholder}
          style={styles.searchInput}
          autoCapitalize="none"
          autoCorrect={false}
        />

        <View style={styles.searchResults}>
          {loading ? (
            <View style={styles.loadingRow}>
              <ActivityIndicator size="small" color={colors.vividOrange} />
            </View>
          ) : filteredIngredients.length > 0 ? (
            filteredIngredients.map((ingredient) => {
              const alreadyAdded = knownIngredientIds.has(ingredient.id);
              const isAdding = submittingId === ingredient.id;

              return (
                <Pressable
                  key={ingredient.id}
                  onPress={() =>
                    !alreadyAdded && handleAddIngredient(ingredient)
                  }
                  disabled={alreadyAdded || isAdding}
                  style={[
                    styles.searchRow,
                    alreadyAdded && styles.searchRowMuted,
                  ]}
                >
                  <View style={styles.searchRowText}>
                    <Text style={styles.searchName}>{ingredient.name}</Text>
                    {ingredient.category ? (
                      <Text style={styles.searchMeta}>
                        {ingredient.category}
                      </Text>
                    ) : null}
                  </View>

                  <Text
                    style={[
                      styles.actionPill,
                      alreadyAdded && styles.actionPillAdded,
                    ]}
                  >
                    {alreadyAdded ? "Added" : isAdding ? "..." : "+"}
                  </Text>
                </Pressable>
              );
            })
          ) : (
            <Text style={styles.emptyText}>
              No ingredients match your search.
            </Text>
          )}
        </View>
      </View>

      <View style={styles.listContainer}>
        <Text style={styles.sectionTitle}>On my list</Text>

        {loading ? (
          <View style={styles.emptyState}>
            <ActivityIndicator size="small" color={colors.vividOrange} />
          </View>
        ) : entries.length === 0 ? (
          <View style={styles.emptyState}>
            <Text style={styles.emptyText}>Your shopping list is empty.</Text>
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
                    {entry.ingredient?.name ?? "Ingredient"}
                  </Text>
                  {entry.ingredient?.category ? (
                    <Text style={styles.listItemMeta}>
                      {entry.ingredient.category}
                    </Text>
                  ) : null}
                </View>

                <Pressable onPress={() => handleRemoveEntry(entry.id)}>
                  <Text style={styles.removeText}>Remove</Text>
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
  searchCard: {
    backgroundColor: colors.white,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: colors.dividerGray,
    padding: 12,
    marginBottom: 18,
  },
  searchInput: {
    backgroundColor: colors.offWhite,
    borderWidth: 1,
    borderColor: colors.dividerGray,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 15,
    color: colors.darkNavy,
  },
  searchResults: {
    marginTop: 10,
    gap: 8,
  },
  searchRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderWidth: 1,
    borderColor: colors.dividerGray,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    backgroundColor: colors.white,
  },
  searchRowMuted: {
    opacity: 0.65,
  },
  searchRowText: {
    flex: 1,
    marginRight: 12,
  },
  searchName: {
    fontSize: 15,
    fontWeight: "600",
    color: colors.darkNavy,
  },
  searchMeta: {
    marginTop: 2,
    fontSize: 12,
    color: colors.mutedGray,
  },
  actionPill: {
    minWidth: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: colors.vividOrange,
    color: colors.white,
    textAlign: "center",
    textAlignVertical: "center",
    fontSize: 22,
    fontWeight: "700",
    lineHeight: 34,
  },
  actionPillAdded: {
    backgroundColor: colors.softGreen,
    color: colors.successGreen,
    fontSize: 12,
    fontWeight: "700",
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
  removeText: {
    fontSize: 12,
    fontWeight: "600",
    color: colors.mildBrown,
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
