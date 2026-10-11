import { MaterialCommunityIcons, MaterialIcons } from "@expo/vector-icons";
import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useMemo, useState } from "react";
import {
  FlatList,
  Image,
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import { getPantry, type PantryEntry } from "../apis/pantry";
import { deleteRecipe, getRecipes, type Recipe } from "../apis/recipes";
import { getShoppingLists } from "../apis/shoppingLists";
import { useIngredientStatusMap } from "../hooks/useIngredientStatusMap";
import type { TranslationDictionary } from "../i18n";
import { formatTotalTime } from "../lib/formatTime";
import { colors } from "../theme/colors";

const CARD_WIDTH = 170;
const CARD_ASPECT_RATIO = 1.3;

type Props = {
  t: TranslationDictionary;
};

export default function RecipesScreen({ t }: Props) {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const [recipes, setRecipes] = useState<Recipe[]>([]);
  const [pantryEntries, setPantryEntries] = useState<PantryEntry[]>([]);
  const [shoppingListEntries, setShoppingListEntries] = useState<
    Awaited<ReturnType<typeof getShoppingLists>>[number]["entries"]
  >([]);
  const [loading, setLoading] = useState(true);

  const numColumns = width >= 600 ? 2 : 1;

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      const [recipeData, pantryData, shoppingLists] = await Promise.all([
        getRecipes(),
        getPantry(),
        getShoppingLists(),
      ]);
      setRecipes(recipeData);
      setPantryEntries(pantryData);
      setShoppingListEntries(shoppingLists[0]?.entries ?? []);
    } catch (error) {
      console.error(error);
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void loadData();
    }, [loadData]),
  );

  const ingredientStatusMap = useIngredientStatusMap(
    pantryEntries,
    shoppingListEntries,
  );

  const recipeCards = useMemo(() => {
    return recipes.map((recipe) => {
      const recipeIngredients = recipe.ingredients ?? [];
      const total = recipeIngredients.length;
      const matched = recipeIngredients.filter(
        (ri) => ingredientStatusMap[ri.ingredientId]?.inPantry,
      ).length;
      const missing = recipeIngredients
        .filter((ri) => !ingredientStatusMap[ri.ingredientId]?.inPantry)
        .map((ri) => ri.ingredient?.name ?? t.common.ingredientFallback);
      const canMake = total > 0 && matched === total;
      const totalTime = formatTotalTime(recipe.prepTimeMin, recipe.cookTimeMin);
      return { recipe, total, matched, missing, canMake, totalTime };
    });
  }, [recipes, ingredientStatusMap, t.common.ingredientFallback]);

  const _handleDeleteRecipe = async (id: string) => {
    try {
      await deleteRecipe(id);
      setRecipes((current) => current.filter((r) => r.id !== id));
    } catch (error) {
      console.error(error);
    }
  };

  const renderRecipeCard = ({
    item: { recipe, total, matched, missing, canMake, totalTime },
  }: {
    item: {
      recipe: Recipe;
      total: number;
      matched: number;
      missing: string[];
      canMake: boolean;
      totalTime: string;
    };
  }) => (
    <Pressable
      onPress={() => router.push(`/recipes/${recipe.id}`)}
      style={styles.recipeCard}
      hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
    >
      {/* Image */}
      <View style={styles.cardImageContainer}>
        {recipe.imageUrl ? (
          <Image
            source={{ uri: recipe.imageUrl }}
            style={styles.cardImage}
            resizeMode="cover"
          />
        ) : (
          <View style={styles.cardImagePlaceholder}>
            <MaterialIcons
              name="menu-book"
              size={32}
              color={colors.mutedGray}
            />
          </View>
        )}
        {recipe.category && (
          <View style={styles.categoryBadge}>
            <Text style={styles.categoryBadgeText}>{recipe.category.name}</Text>
          </View>
        )}
      </View>

      {/* Content */}
      <View style={styles.cardContent}>
        <Text style={styles.cardTitle} numberOfLines={2}>
          {recipe.title}
        </Text>

        <View style={styles.cardMeta}>
          {totalTime && (
            <View style={styles.metaItem}>
              <MaterialCommunityIcons
                name="clock-outline"
                size={12}
                color={colors.mutedGray}
              />
              <Text style={styles.metaText}>{totalTime}</Text>
            </View>
          )}
          <View style={styles.metaItem}>
            <MaterialCommunityIcons
              name="account-group-outline"
              size={12}
              color={colors.mutedGray}
            />
            <Text style={styles.metaText}>
              {recipe.servings} {t.common.servings.toLowerCase()}
            </Text>
          </View>
        </View>

        {recipe.description && (
          <Text style={styles.cardDescription} numberOfLines={2}>
            {recipe.description}
          </Text>
        )}

        <View style={styles.cardFooter}>
          <View style={styles.matchRow}>
            <Text style={styles.matchText}>
              {t.recipes.matchStatus
                .replace("{matched}", String(matched))
                .replace("{total}", String(total))}
            </Text>
            {canMake && total > 0 && (
              <Text style={styles.canMakeBadge}>{t.recipes.canMake}</Text>
            )}
          </View>
          {missing.length > 0 && (
            <Text style={styles.missingText} numberOfLines={1}>
              {t.recipes.missingPrefix}
              {missing.slice(0, 2).join(", ")}
              {missing.length > 2 ? "..." : ""}
            </Text>
          )}
        </View>
      </View>
    </Pressable>
  );

  if (loading) {
    return (
      <View style={styles.container}>
        <View style={styles.header}>
          <Text style={styles.title}>{t.screenTitles.recipes}</Text>
        </View>
        <View style={styles.loadingContainer}>
          <Text style={styles.loading}>{t.common.loading}</Text>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>{t.screenTitles.recipes}</Text>
        <Pressable
          onPress={() => router.push("/recipes/new")}
          style={styles.addButton}
        >
          <MaterialIcons name="add" size={24} color={colors.white} />
        </Pressable>
      </View>

      {recipeCards.length === 0 ? (
        <View style={styles.emptyState}>
          <MaterialIcons name="menu-book" size={48} color={colors.mutedGray} />
          <Text style={styles.emptyText}>{t.recipes.emptyState}</Text>
        </View>
      ) : numColumns === 1 ? (
        <FlatList
          data={recipeCards}
          keyExtractor={(item) => item.recipe.id}
          renderItem={renderRecipeCard}
          contentContainerStyle={styles.list}
          showsVerticalScrollIndicator={false}
        />
      ) : (
        <FlatList
          data={recipeCards}
          keyExtractor={(item) => item.recipe.id}
          renderItem={renderRecipeCard}
          numColumns={2}
          columnWrapperStyle={styles.gridColumnWrapper}
          contentContainerStyle={styles.grid}
          showsVerticalScrollIndicator={false}
        />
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
    paddingBottom: 100,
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
  loadingContainer: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  loading: {
    color: colors.mutedGray,
    textAlign: "center",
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
    paddingBottom: 20,
    gap: 12,
  },
  grid: {
    paddingBottom: 20,
  },
  gridColumnWrapper: {
    justifyContent: "space-between",
  },
  recipeCard: {
    width: CARD_WIDTH,
    backgroundColor: colors.white,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.dividerGray,
    overflow: "hidden",
    marginBottom: 12,
  },
  cardImageContainer: {
    width: "100%",
    height: CARD_WIDTH / CARD_ASPECT_RATIO,
    backgroundColor: colors.paleOrange,
    position: "relative",
    overflow: "hidden",
  },
  cardImage: {
    width: "100%",
    height: "100%",
  },
  cardImagePlaceholder: {
    width: "100%",
    height: "100%",
    alignItems: "center",
    justifyContent: "center",
  },
  categoryBadge: {
    position: "absolute",
    top: 8,
    left: 8,
    backgroundColor: colors.vividOrange,
    borderRadius: 12,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  categoryBadgeText: {
    fontSize: 10,
    fontWeight: "600",
    color: colors.white,
  },
  cardContent: {
    padding: 10,
    gap: 6,
  },
  cardTitle: {
    fontSize: 14,
    fontWeight: "700",
    color: colors.darkNavy,
    lineHeight: 18,
  },
  cardMeta: {
    flexDirection: "row",
    gap: 8,
  },
  metaItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 2,
  },
  metaText: {
    fontSize: 11,
    color: colors.mutedGray,
  },
  cardDescription: {
    fontSize: 11,
    color: colors.mutedGray,
    lineHeight: 14,
  },
  cardFooter: {
    marginTop: 4,
    gap: 2,
  },
  matchRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  matchText: {
    fontSize: 11,
    color: colors.mutedGray,
  },
  canMakeBadge: {
    fontSize: 10,
    fontWeight: "700",
    color: colors.successGreen,
  },
  missingText: {
    fontSize: 10,
    color: colors.vividOrange,
    fontWeight: "500",
  },
});
