import { MaterialIcons } from "@expo/vector-icons";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Animated,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";

import { type CartEntry, getCart } from "../apis/cart";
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
  updatePantryEntry,
} from "../apis/pantry";
import IngredientModal, {
  type IngredientFormState,
} from "../components/IngredientModal";
import IngredientTypeahead from "../components/IngredientTypeahead";
import { type TranslationDictionary } from "../i18n";
import { colors } from "../theme/colors";

const emptyCreateForm: IngredientFormState = {
  name: "",
  unit: "",
  category: "",
  price: "",
  supermarket: "",
};

type IngredientStatus = {
  inPantry: boolean;
  inCart: boolean;
};

const buildIngredientStatusMap = (
  pantryEntries: PantryEntry[],
  cartEntries: CartEntry[],
) => {
  const statusMap = new Map<string, IngredientStatus>();

  pantryEntries.forEach((entry) => {
    const current = statusMap.get(entry.ingredientId) ?? {
      inPantry: false,
      inCart: false,
    };

    statusMap.set(entry.ingredientId, {
      ...current,
      inPantry: true,
    });
  });

  cartEntries.forEach((entry) => {
    const current = statusMap.get(entry.ingredientId) ?? {
      inPantry: false,
      inCart: false,
    };

    statusMap.set(entry.ingredientId, {
      ...current,
      inCart: true,
    });
  });

  return statusMap;
};

export default function PantryScreen({ t }: { t: TranslationDictionary }) {
  const [ingredients, setIngredients] = useState<Ingredient[]>([]);
  const [entries, setEntries] = useState<PantryEntry[]>([]);
  const [cartEntries, setCartEntries] = useState<CartEntry[]>([]);
  const [searchText, setSearchText] = useState("");
  const [loading, setLoading] = useState(true);
  const [submittingId, setSubmittingId] = useState<string | null>(null);
  const [createSheetOpen, setCreateSheetOpen] = useState(false);
  const [createForm, setCreateForm] =
    useState<IngredientFormState>(emptyCreateForm);
  const [submittingIngredient, setSubmittingIngredient] = useState(false);
  const createSheetTranslateY = useRef(new Animated.Value(360)).current;

  const loadPantryData = async () => {
    try {
      setLoading(true);

      const [ingredientData, pantryData, cartData] = await Promise.all([
        getIngredients(),
        getPantry(),
        getCart(),
      ]);

      setIngredients(ingredientData);
      setEntries(pantryData);
      setCartEntries(cartData[0]?.entries ?? []);
    } catch (error) {
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadPantryData();
  }, []);

  useEffect(() => {
    if (!createSheetOpen) {
      Animated.spring(createSheetTranslateY, {
        toValue: 360,
        useNativeDriver: true,
        tension: 80,
        friction: 12,
      }).start();
      return;
    }

    createSheetTranslateY.setValue(360);
    Animated.spring(createSheetTranslateY, {
      toValue: 0,
      useNativeDriver: true,
      tension: 80,
      friction: 12,
    }).start();
  }, [createSheetOpen, createSheetTranslateY]);

  const ingredientStatusMap = useMemo(
    () => Object.fromEntries(buildIngredientStatusMap(entries, cartEntries)),
    [cartEntries, entries],
  );

  const knownIngredientIds = useMemo(
    () => new Set(entries.map((entry) => entry.ingredientId)),
    [entries],
  );

  const resetCreateSheet = () => {
    setCreateSheetOpen(false);
    setCreateForm(emptyCreateForm);
  };

  const handleOpenCreateIngredientSheet = (ingredientName: string) => {
    const trimmedName = ingredientName.trim();
    setCreateForm({
      ...emptyCreateForm,
      name: trimmedName,
    });
    setCreateSheetOpen(true);
  };

  const handleSubmitCreateIngredient = async () => {
    if (!createForm.name.trim()) {
      return;
    }

    setSubmittingIngredient(true);

    try {
      const payload = {
        name: createForm.name.trim(),
        unit: createForm.unit.trim() || undefined,
        category: createForm.category.trim() || undefined,
        price: createForm.price === "" ? undefined : Number(createForm.price),
        supermarket: createForm.supermarket.trim() || undefined,
      };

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
          ingredient.name.trim().toLowerCase() ===
          createForm.name.trim().toLowerCase(),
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
    setSubmittingId(ingredient.id);

    try {
      const createdEntry = await createPantryEntry({
        ingredientId: ingredient.id,
        quantity: 1,
      });

      setEntries((currentEntries) => [createdEntry, ...currentEntries]);
      setSearchText("");
    } catch (error) {
      console.error(error);
    } finally {
      setSubmittingId(null);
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

  return (
    <View style={styles.container}>
      <Text style={styles.title}>{t.screenTitles.pantry}</Text>

      <IngredientTypeahead
        t={t}
        ingredients={ingredients}
        value={searchText}
        onChangeText={setSearchText}
        onCreate={handleOpenCreateIngredientSheet}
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

      <View style={styles.listContainer}>
        <Text style={styles.sectionTitle}>{t.pantry.sectionTitle}</Text>

        {loading ? (
          <View style={styles.emptyState}>
            <ActivityIndicator size="small" color={colors.vividOrange} />
          </View>
        ) : entries.length === 0 ? (
          <View style={styles.emptyState}>
            <Text style={styles.emptyText}>{t.pantry.emptyState}</Text>
          </View>
        ) : (
          <ScrollView
            contentContainerStyle={styles.listContent}
            showsVerticalScrollIndicator={false}
          >
            {entries.map((entry) => (
              <View key={entry.id} style={styles.listItem}>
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
                    <MaterialIcons
                      name="add"
                      size={16}
                      color={colors.darkNavy}
                    />
                  </Pressable>
                </View>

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
});
