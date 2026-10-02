import { MaterialIcons, MaterialCommunityIcons } from "@expo/vector-icons";
import { useEffect, useState } from "react";
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  Image,
  ActivityIndicator,
} from "react-native";

import {
  addIngredientToShoppingList,
  getShoppingLists,
} from "../apis/shoppingLists";
import {
  createPantryEntry,
  getPantry,
  type PantryEntry,
} from "../apis/pantry";
import {
  deleteRecipe,
  getRecipeById,
  type Recipe,
  updateRecipe,
} from "../apis/recipes";
import IngredientStatusIcon from "../components/IngredientStatusIcon";
import { useIngredientStatusMap } from "../hooks/useIngredientStatusMap";
import { type TranslationDictionary } from "../i18n";
import { colors } from "../theme/colors";
import { formatTotalTime } from "../lib/formatTime";
import { useRouter } from "expo-router";

const HERO_HEIGHT = 200;

type Props = {
  t: TranslationDictionary;
  recipeId: string;
};

export default function RecipeDetailScreen({ t, recipeId }: Props) {
  const router = useRouter();
  const [recipe, setRecipe] = useState<Recipe | null>(null);
  const [pantryEntries, setPantryEntries] = useState<PantryEntry[]>([]);
  const [shoppingListEntries, setShoppingListEntries] = useState<
    Awaited<ReturnType<typeof getShoppingLists>>[number]["entries"]
  >([]);
  const [loading, setLoading] = useState(true);
  const [shoppingListId, setShoppingListId] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [imageError, setImageError] = useState(false);

  const loadData = async () => {
    try {
      setLoading(true);
      const [recipeData, pantryData, shoppingLists] = await Promise.all([
        getRecipeById(recipeId),
        getPantry(),
        getShoppingLists(),
      ]);
      setRecipe(recipeData);
      setPantryEntries(pantryData);
      setShoppingListId(shoppingLists[0]?.id ?? null);
      setShoppingListEntries(shoppingLists[0]?.entries ?? []);
    } catch (error) {
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadData();
  }, [recipeId]);

  const ingredientStatusMap = useIngredientStatusMap(pantryEntries, shoppingListEntries);

  const handleAddMissingToList = async () => {
    if (!recipe || !shoppingListId) return;

    for (const ri of recipe.ingredients) {
      if (ingredientStatusMap[ri.ingredientId]?.inPantry) {
        continue;
      }
      if (ingredientStatusMap[ri.ingredientId]?.inShoppingList) {
        continue;
      }
      try {
        await addIngredientToShoppingList({
          shoppingListId,
          ingredientId: ri.ingredientId,
          quantity: ri.quantity ?? 1,
        });
      } catch (error) {
        console.error(error);
      }
    }
    void loadData();
  };

  const handleQuickAddToPantry = async (ingredientId: string) => {
    try {
      const createdEntry = await createPantryEntry({
        ingredientId,
        quantity: 1,
      });
      setPantryEntries((current) => [createdEntry, ...current]);
    } catch (error) {
      console.error(error);
    }
  };

  const handleQuickAddToShoppingList = async (
    ingredientId: string,
    quantity?: number,
  ) => {
    if (!shoppingListId) return;
    try {
      const createdEntry = await addIngredientToShoppingList({
        shoppingListId,
        ingredientId,
        quantity: quantity ?? 1,
      });
      setShoppingListEntries((current) => [createdEntry, ...current]);
    } catch (error) {
      console.error(error);
    }
  };

  const handleDeleteRecipe = async () => {
    if (!recipe) return;
    setDeleting(true);
    try {
      await deleteRecipe(recipe.id);
      router.replace("/recipes");
    } catch (error) {
      console.error(error);
    } finally {
      setDeleting(false);
    }
  };

  const handleEditPress = () => {
    router.push(`/recipes/${recipeId}/edit`);
  };

  if (loading) {
    return (
      <View style={styles.container}>
        <ActivityIndicator size="large" color={colors.vividOrange} style={styles.loading} />
      </View>
    );
  }

  if (!recipe) {
    return (
      <View style={styles.container}>
        <Text style={styles.error}>{t.recipes.noRecipes}</Text>
      </View>
    );
  }

  const totalTime = formatTotalTime(recipe.prepTimeMin, recipe.cookTimeMin);
  const matchedIngredients = recipe.ingredients.filter((ri) =>
    ingredientStatusMap[ri.ingredientId]?.inPantry,
  ).length;
  const missingIngredients = recipe.ingredients
    .filter((ri) => !ingredientStatusMap[ri.ingredientId]?.inPantry)
    .map((ri) => ri.ingredient?.name ?? t.common.ingredientFallback);

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      {/* Hero Image */}
      <View style={styles.hero}>
        {recipe.imageUrl && !imageError ? (
          <Image
            source={{ uri: recipe.imageUrl }}
            style={styles.heroImage}
            onError={() => setImageError(true)}
            resizeMode="cover"
          />
        ) : (
          <View style={styles.heroPlaceholder}>
            <MaterialIcons name="menu-book" size={64} color={colors.mutedGray} />
          </View>
        )}
      </View>

      <View style={styles.details}>
        {/* Title & Category */}
        <View style={styles.header}>
          <View style={styles.titleSection}>
            <Text style={styles.title}>{recipe.title}</Text>
            {recipe.category && (
              <View style={styles.categoryBadge}>
                <Text style={styles.categoryBadgeText}>{recipe.category.name}</Text>
              </View>
            )}
          </View>
        </View>

        {/* Meta: Time, Servings */}
        <View style={styles.meta}>
          {totalTime && (
            <View style={styles.metaItem}>
              <MaterialCommunityIcons name="clock-outline" size={16} color={colors.mutedGray} />
              <Text style={styles.metaText}>{totalTime}</Text>
            </View>
          )}
          <View style={styles.metaItem}>
            <MaterialCommunityIcons name="account-group-outline" size={16} color={colors.mutedGray} />
            <Text style={styles.metaText}>{t.common.servings}: {recipe.servings}</Text>
          </View>
        </View>

        {/* Description */}
        {recipe.description && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>{t.recipes.description}</Text>
            <Text style={styles.description}>{recipe.description}</Text>
          </View>
        )}

        {/* Ingredients */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>{t.recipes.matchStatus.replace("{matched}", String(matchedIngredients)).replace("{total}", String(recipe.ingredients.length))}</Text>
            {missingIngredients.length > 0 && (
              <Text style={styles.missingText}>
                {t.recipes.missingPrefix}{missingIngredients.join(", ")}
              </Text>
            )}
            {matchedIngredients === recipe.ingredients.length && recipe.ingredients.length > 0 && (
              <Text style={styles.canMakeText}>{t.recipes.canMake}</Text>
            )}
          </View>
          <View style={styles.ingredientsList}>
            {recipe.ingredients.length === 0 ? (
              <Text style={styles.noSteps}>{t.recipes.noIngredients}</Text>
            ) : (
              recipe.ingredients.map((ri) => (
                <View key={ri.id} style={styles.ingredientRow}>
                  <View style={styles.ingredientInfo}>
                    <Text style={styles.ingredientName}>
                      {ri.ingredient?.name ?? t.common.ingredientFallback}
                    </Text>
                    <Text style={styles.ingredientQuantity}>
                      {ri.quantity} {ri.ingredient?.unit ?? ""}
                    </Text>
                  </View>
                  <IngredientStatusIcon
                    status={
                      ingredientStatusMap[ri.ingredientId] ?? {
                        inPantry: false,
                        inShoppingList: false,
                      }
                    }
                    onAddToPantry={() =>
                      handleQuickAddToPantry(ri.ingredientId)
                    }
                    onAddToShoppingList={() =>
                      handleQuickAddToShoppingList(
                        ri.ingredientId,
                        ri.quantity ?? 1,
                      )
                    }
                  />
                </View>
              ))
            )}
          </View>
        </View>

        {/* Steps */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>{t.recipes.steps}</Text>
          <View style={styles.stepsList}>
            {recipe.steps && recipe.steps.length > 0 ? (
              recipe.steps.map((step, index) => (
                <View key={step.id} style={styles.stepRow}>
                  <Text style={styles.stepNumber}>{index + 1}.</Text>
                  <Text style={styles.stepText}>{step.text}</Text>
                </View>
              ))
            ) : (
              <Text style={styles.noSteps}>{t.recipes.noSteps}</Text>
            )}
          </View>
        </View>

        {/* Actions */}
        <View style={styles.actions}>
          {missingIngredients.length > 0 && (
            <Pressable onPress={() => handleAddMissingToList()} style={styles.actionButton}>
              <Text style={styles.actionButtonText}>{t.recipes.addMissing}</Text>
            </Pressable>
          )}
          <Pressable onPress={handleEditPress} style={styles.actionButtonSecondary}>
            <Text style={styles.actionButtonTextSecondary}>{t.recipes.editRecipe}</Text>
          </Pressable>
          <Pressable onPress={handleDeleteRecipe} style={styles.actionButtonDestructive} disabled={deleting}>
            <Text style={styles.actionButtonTextDestructive}>
              {deleting ? t.common.saving : t.recipes.deleteRecipe}
            </Text>
          </Pressable>
          <Pressable style={styles.actionButtonDisabled}>
            <Text style={styles.actionButtonTextDisabled}>{t.recipes.cookMode}</Text>
          </Pressable>
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.offWhite,
  },
  loading: {
    position: "absolute",
    top: "50%",
    left: "50%",
    marginLeft: -12,
    marginTop: -12,
  },
  content: {
    paddingBottom: 24,
  },
  hero: {
    height: HERO_HEIGHT,
    width: "100%",
    backgroundColor: colors.paleOrange,
    overflow: "hidden",
  },
  heroImage: {
    width: "100%",
    height: "100%",
  },
  heroPlaceholder: {
    width: "100%",
    height: "100%",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.paleOrange,
  },
  details: {
    paddingHorizontal: 16,
    paddingTop: 16,
  },
  header: {
    marginBottom: 12,
  },
  titleSection: {
    gap: 8,
  },
  title: {
    fontSize: 24,
    fontWeight: "700",
    color: colors.darkNavy,
  },
  categoryBadge: {
    alignSelf: "flex-start",
    backgroundColor: colors.vividOrange,
    borderRadius: 20,
    paddingHorizontal: 12,
    paddingVertical: 4,
  },
  categoryBadgeText: {
    fontSize: 12,
    fontWeight: "600",
    color: colors.white,
  },
  meta: {
    flexDirection: "row",
    gap: 16,
    marginBottom: 16,
  },
  metaItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  metaText: {
    fontSize: 13,
    color: colors.darkNavy,
  },
  section: {
    marginBottom: 20,
  },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 8,
    marginBottom: 12,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: colors.darkNavy,
  },
  missingText: {
    fontSize: 13,
    color: colors.vividOrange,
    fontWeight: "500",
  },
  canMakeText: {
    fontSize: 13,
    color: colors.successGreen,
    fontWeight: "700",
  },
  description: {
    fontSize: 14,
    color: colors.darkNavy,
    lineHeight: 20,
  },
  ingredientsList: {
    gap: 8,
  },
  ingredientRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: colors.dividerGray,
  },
  ingredientInfo: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  ingredientName: {
    fontSize: 14,
    fontWeight: "500",
    color: colors.darkNavy,
  },
  ingredientQuantity: {
    fontSize: 13,
    color: colors.mutedGray,
  },
  stepsList: {
    gap: 12,
  },
  stepRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
  },
  stepNumber: {
    fontSize: 14,
    fontWeight: "700",
    color: colors.vividOrange,
    minWidth: 24,
    marginTop: 2,
  },
  stepText: {
    fontSize: 14,
    color: colors.darkNavy,
    lineHeight: 20,
    flex: 1,
  },
  noSteps: {
    fontSize: 14,
    color: colors.mutedGray,
    fontStyle: "italic",
    textAlign: "center",
    paddingVertical: 16,
  },
  actions: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 12,
    marginTop: 8,
  },
  actionButton: {
    flex: 1,
    minWidth: 140,
    paddingVertical: 12,
    borderRadius: 10,
    backgroundColor: colors.vividOrange,
    alignItems: "center",
  },
  actionButtonText: {
    fontSize: 14,
    fontWeight: "600",
    color: colors.white,
  },
  actionButtonSecondary: {
    flex: 1,
    minWidth: 140,
    paddingVertical: 12,
    borderRadius: 10,
    backgroundColor: colors.paleOrange,
    alignItems: "center",
    borderWidth: 1,
    borderColor: colors.vividOrange,
  },
  actionButtonTextSecondary: {
    fontSize: 14,
    fontWeight: "600",
    color: colors.vividOrange,
  },
  actionButtonDestructive: {
    flex: 1,
    minWidth: 140,
    paddingVertical: 12,
    borderRadius: 10,
    backgroundColor: "transparent",
    alignItems: "center",
    borderWidth: 1,
    borderColor: colors.vividOrange,
  },
  actionButtonTextDestructive: {
    fontSize: 14,
    fontWeight: "600",
    color: colors.vividOrange,
  },
  actionButtonDisabled: {
    flex: 1,
    minWidth: 140,
    paddingVertical: 12,
    borderRadius: 10,
    backgroundColor: colors.dividerGray,
    alignItems: "center",
  },
  actionButtonTextDisabled: {
    fontSize: 14,
    fontWeight: "600",
    color: colors.mutedGray,
  },
  error: {
    textAlign: "center",
    marginTop: 40,
    color: colors.mutedGray,
  },
});