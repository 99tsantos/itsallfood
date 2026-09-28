import { MaterialIcons } from "@expo/vector-icons";
import { useEffect, useMemo, useState } from "react";
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";

import { addIngredientToCart, getCart } from "../apis/cart";
import { getPantry, type PantryEntry } from "../apis/pantry";
import {
  createRecipe,
  deleteRecipe,
  getRecipeById,
  getRecipes,
  type Recipe,
  type RecipeIngredient,
  updateRecipe,
} from "../apis/recipes";
import { useIngredientStatusMap } from "../hooks/useIngredientStatusMap";
import { type TranslationDictionary } from "../i18n";
import { colors } from "../theme/colors";

export default function RecipesScreen({ t }: { t: TranslationDictionary }) {
  const [recipes, setRecipes] = useState<Recipe[]>([]);
  const [pantryEntries, setPantryEntries] = useState<PantryEntry[]>([]);
  const [cartEntries, setCartEntries] = useState<
    Awaited<ReturnType<typeof getCart>>[number]["entries"]
  >([]);
  const [loading, setLoading] = useState(true);
  const [creatingRecipe, setCreatingRecipe] = useState(false);
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [formData, setFormData] = useState({
    title: "",
    instructions: "",
    servings: "2",
  });

  const loadData = async () => {
    try {
      setLoading(true);
      const [recipeData, pantryData, cartData] = await Promise.all([
        getRecipes(),
        getPantry(),
        getCart(),
      ]);
      setRecipes(recipeData);
      setPantryEntries(pantryData);
      setCartEntries(cartData[0]?.entries ?? []);
    } catch (error) {
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadData();
  }, []);

  const ingredientStatusMap = useIngredientStatusMap(pantryEntries, cartEntries);

  const recipeMatches = useMemo(() => {
    return recipes.map((recipe) => {
      const recipeIngredients = recipe.ingredients ?? [];
      const total = recipeIngredients.length;
      const matched = recipeIngredients.filter((ri) =>
        ingredientStatusMap[ri.ingredientId]?.inPantry,
      ).length;
      const missing = recipeIngredients
        .filter((ri) => !ingredientStatusMap[ri.ingredientId]?.inPantry)
        .map((ri) => ri.ingredient?.name ?? t.common.ingredientFallback);
      const canMake = total > 0 && matched === total;
      return { recipe, total, matched, missing, canMake };
    });
  }, [recipes, ingredientStatusMap, t.common.ingredientFallback]);

  const handleCreateRecipe = async () => {
    if (!formData.title.trim() || !formData.instructions.trim()) return;
    setCreatingRecipe(true);
    try {
      const newRecipe = await createRecipe({
        title: formData.title.trim(),
        instructions: formData.instructions.trim(),
        servings: Number(formData.servings) || 2,
      });
      setRecipes((current) => [newRecipe, ...current]);
      setFormData({ title: "", instructions: "", servings: "2" });
      setShowCreateForm(false);
    } catch (error) {
      console.error(error);
    } finally {
      setCreatingRecipe(false);
    }
  };

  const handleAddMissingToList = async (missing: string[], recipeId: string) => {
    const recipe = recipes.find((r) => r.id === recipeId);
    if (!recipe) return;

    for (const ri of recipe.ingredients) {
      const isMissing = missing.includes(
        ri.ingredient?.name ?? t.common.ingredientFallback,
      );
      if (isMissing) {
        try {
          await addIngredientToCart({
            shoppingListId: cartEntries[0]?.shoppingListId ?? "",
            ingredientId: ri.ingredientId,
            quantity: ri.quantity ?? 1,
            checked: false,
          });
        } catch (error) {
          console.error(error);
        }
      }
    }
    void loadData();
  };

  const handleDeleteRecipe = async (id: string) => {
    try {
      await deleteRecipe(id);
      setRecipes((current) => current.filter((r) => r.id !== id));
    } catch (error) {
      console.error(error);
    }
  };

  if (loading) {
    return (
      <View style={styles.container}>
        <Text style={styles.title}>{t.screenTitles.recipes}</Text>
        <Text style={styles.loading}>{t.common.loading}</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>{t.screenTitles.recipes}</Text>
        <Pressable onPress={() => setShowCreateForm(true)} style={styles.addButton}>
          <MaterialIcons name="add" size={24} color={colors.white} />
        </Pressable>
      </View>

      {showCreateForm && (
        <View style={styles.createFormOverlay}>
          <View style={styles.createForm}>
            <Text style={styles.formTitle}>{t.common.addIngredient}</Text>
            <Text style={styles.formLabel}>{t.common.name}</Text>
            <TextInput
              style={styles.formInput}
              onChangeText={(text) => setFormData((prev) => ({ ...prev, title: text }))}
              value={formData.title}
              placeholder={t.common.examples.tomato}
              autoCapitalize="words"
              autoCorrect={false}
            />
            <Text style={styles.formLabel}>{t.common.instructions}</Text>
            <TextInput
              style={[styles.formInput, styles.formInputMultiline]}
              onChangeText={(text) => setFormData((prev) => ({ ...prev, instructions: text }))}
              value={formData.instructions}
              placeholder="Recipe instructions..."
              multiline
              numberOfLines={4}
              autoCapitalize="sentences"
            />
            <Text style={styles.formLabel}>{t.common.servings}</Text>
            <TextInput
              style={styles.formInput}
              onChangeText={(text) => setFormData((prev) => ({ ...prev, servings: text }))}
              value={formData.servings}
              keyboardType="numeric"
              placeholder="2"
            />
            <View style={styles.formButtons}>
              <Pressable onPress={() => setShowCreateForm(false)} style={styles.cancelButton}>
                <Text style={styles.cancelButtonText}>{t.common.close}</Text>
              </Pressable>
              <Pressable onPress={handleCreateRecipe} style={styles.submitButton} disabled={creatingRecipe}>
                <Text style={styles.submitButtonText}>
                  {creatingRecipe ? t.common.saving : t.common.submit}
                </Text>
              </Pressable>
            </View>
          </View>
        </View>
      )}

      {recipeMatches.length === 0 ? (
        <View style={styles.emptyState}>
          <MaterialIcons name="menu-book" size={48} color={colors.mutedGray} />
          <Text style={styles.emptyText}>{t.recipes.emptyState}</Text>
        </View>
      ) : (
        <View style={[styles.list, { flex: 1 }]}>
          {recipeMatches.map(({ recipe, total, matched, missing, canMake }) => (
            <View key={recipe.id} style={styles.recipeCard}>
              <View style={styles.recipeCardHeader}>
                <Text style={styles.recipeCardTitle}>{recipe.title}</Text>
                <Pressable
                  onPress={() => handleDeleteRecipe(recipe.id)}
                  hitSlop={12}
                  style={styles.deleteButton}
                >
                  <MaterialIcons name="delete" size={20} color={colors.vividOrange} />
                </Pressable>
              </View>

              <Text style={styles.recipeCardMeta}>
                {t.recipes.matchStatus.replace("{matched}", String(matched)).replace("{total}", String(total))}
                {missing.length > 0 && (
                  <>
                    <Text>{t.recipes.missingPrefix}</Text>
                    <Text style={styles.missingText}>{missing.join(", ")}</Text>
                  </>
                )}
                {canMake && <Text style={styles.canMakeText}>{t.recipes.canMake}</Text>}
              </Text>

              {(missing.length > 0 || canMake) && (
                <Pressable
                  onPress={() => handleAddMissingToList(missing, recipe.id)}
                  style={styles.addMissingButton}
                  disabled={missing.length === 0 && canMake}
                >
                  <Text style={styles.addMissingButtonText}>
                    {missing.length > 0 ? t.recipes.addMissingToList : t.recipes.addAllToList}
                  </Text>
                </Pressable>
              )}
            </View>
          ))}
        </View>
      )}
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
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 16,
  },
  title: {
    fontSize: 28,
    fontWeight: "700",
    color: colors.darkNavy,
  },
  addButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.vividOrange,
    alignItems: "center",
    justifyContent: "center",
  },
  loading: {
    marginTop: 20,
    color: colors.mutedGray,
    textAlign: "center",
  },
  createFormOverlay: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: "rgba(0,0,0,0.4)",
    justifyContent: "center",
    paddingHorizontal: 16,
    zIndex: 10,
  },
  createForm: {
    backgroundColor: colors.white,
    borderRadius: 16,
    padding: 20,
    gap: 12,
  },
  formTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: colors.darkNavy,
    marginBottom: 8,
  },
  formLabel: {
    fontSize: 13,
    fontWeight: "600",
    color: colors.darkNavy,
    marginTop: 4,
  },
  formInput: {
    backgroundColor: colors.offWhite,
    borderWidth: 1,
    borderColor: colors.dividerGray,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 15,
    color: colors.darkNavy,
  },
  formInputMultiline: {
    minHeight: 100,
    textAlignVertical: "top",
  },
  formButtons: {
    flexDirection: "row",
    justifyContent: "flex-end",
    gap: 12,
    marginTop: 8,
  },
  cancelButton: {
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.dividerGray,
  },
  cancelButtonText: {
    fontSize: 15,
    fontWeight: "600",
    color: colors.darkNavy,
  },
  submitButton: {
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 10,
    backgroundColor: colors.vividOrange,
  },
  submitButtonText: {
    fontSize: 15,
    fontWeight: "600",
    color: colors.white,
  },
  emptyState: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
  },
  emptyText: {
    fontSize: 16,
    color: colors.mutedGray,
    textAlign: "center",
    paddingHorizontal: 20,
  },
  list: {
    flex: 1,
    gap: 12,
  },
  recipeCard: {
    backgroundColor: colors.white,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.dividerGray,
    padding: 16,
  },
  recipeCardHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    marginBottom: 8,
  },
  recipeCardTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: colors.darkNavy,
    flex: 1,
    marginRight: 12,
  },
  deleteButton: {
    padding: 4,
  },
  recipeCardMeta: {
    fontSize: 13,
    color: colors.mutedGray,
    lineHeight: 18,
    marginBottom: 12,
  },
  missingText: {
    color: colors.vividOrange,
    fontWeight: "500",
  },
  canMakeText: {
    color: colors.successGreen,
    fontWeight: "700",
  },
  addMissingButton: {
    paddingVertical: 10,
    borderRadius: 10,
    backgroundColor: colors.vividOrange,
    alignItems: "center",
  },
  addMissingButtonText: {
    fontSize: 14,
    fontWeight: "600",
    color: colors.white,
  },
});