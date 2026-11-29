import { MaterialIcons, MaterialCommunityIcons } from "@expo/vector-icons";
import { useMemo, useState } from "react";
import {
  Pressable,
  StyleSheet,
  Text,
  View,
  Image,
  FlatList,
} from "react-native";

import { usePantryQuery } from "../hooks/queries/usePantry";
import { useRecipesQuery } from "../hooks/queries/useRecipes";
import type { Recipe } from "../apis/recipes";
import ErrorState from "../components/ErrorState";
import { useCurrentShoppingListQuery } from "../hooks/queries/useShoppingLists";
import { useIngredientStatusMap } from "../hooks/useIngredientStatusMap";
import { getCookInfo } from "../lib/cookInfo";
import type { TranslationDictionary } from "../i18n";
import { colors } from "../theme/colors";
import { formatTotalTime } from "../lib/formatTime";
import { useWindowDimensions } from "react-native";
import { useRouter } from "expo-router";

const CARD_WIDTH = 170;
const CARD_ASPECT_RATIO = 1.3;
const RECENT_STRIP_LIMIT = 5;

type RecipeFilter = "all" | "cookable" | "neverTried" | "recent";

type RecipeCard = {
  recipe: Recipe;
  total: number;
  matched: number;
  missing: string[];
  canMake: boolean;
  totalTime: string;
  missingCount: number;
  cookCount: number;
  lastCookedAt: string | null;
};

type Props = {
  t: TranslationDictionary;
};

export default function RecipesScreen({ t }: Props) {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const {
    data: recipes = [],
    isLoading,
    isError: recipesError,
    refetch: refetchRecipes,
  } = useRecipesQuery();
  const { data: pantryEntries = [] } = usePantryQuery();
  const { data: currentList } = useCurrentShoppingListQuery(
    t.shoppingList.defaultName,
  );
  const shoppingListEntries = currentList?.entries ?? [];
  const loading = isLoading;
  const [activeFilter, setActiveFilter] = useState<RecipeFilter>("all");

  const numColumns = width >= 600 ? 2 : 1;

  const ingredientStatusMap = useIngredientStatusMap(
    pantryEntries,
    shoppingListEntries,
  );

  const recipeCards = useMemo(() => {
    return recipes
      .map((recipe) => {
        const recipeIngredients = recipe.ingredients ?? [];
        const total = recipeIngredients.length;
        const matched = recipeIngredients.filter(
          (ri) => ingredientStatusMap[ri.ingredientId]?.inPantry,
        ).length;
        const missing = recipeIngredients
          .filter((ri) => !ingredientStatusMap[ri.ingredientId]?.inPantry)
          .map((ri) => ri.ingredient?.name ?? t.common.ingredientFallback);
        const canMake = total > 0 && matched === total;
        const totalTime = formatTotalTime(
          recipe.prepTimeMin,
          recipe.cookTimeMin,
        );
        // Empty-ingredient recipes sort last instead of pretending to be complete.
        const missingCount =
          total === 0 ? Number.MAX_SAFE_INTEGER : total - matched;
        const { cookCount, lastCookedAt } = getCookInfo(recipe);
        return {
          recipe,
          total,
          matched,
          missing,
          canMake,
          totalTime,
          missingCount,
          cookCount,
          lastCookedAt,
        };
      })
      .sort(
        (a, b) =>
          a.missingCount - b.missingCount ||
          a.recipe.title.localeCompare(b.recipe.title),
      );
  }, [recipes, ingredientStatusMap, t.common.ingredientFallback]);

  const visibleCards = useMemo(() => {
    switch (activeFilter) {
      case "cookable":
        return recipeCards.filter((card) => card.canMake);
      case "neverTried":
        return recipeCards.filter((card) => card.cookCount === 0);
      case "recent":
        return recipeCards
          .filter((card) => card.lastCookedAt != null)
          .sort((a, b) =>
            (b.lastCookedAt ?? "").localeCompare(a.lastCookedAt ?? ""),
          );
      default:
        return recipeCards;
    }
  }, [recipeCards, activeFilter]);

  const recentlyCooked = useMemo(
    () =>
      recipeCards
        .filter((card) => card.lastCookedAt != null)
        .sort((a, b) =>
          (b.lastCookedAt ?? "").localeCompare(a.lastCookedAt ?? ""),
        )
        .slice(0, RECENT_STRIP_LIMIT),
    [recipeCards],
  );

  const filterOptions: { key: RecipeFilter; label: string }[] = [
    { key: "all", label: t.recipes.filterAll },
    { key: "cookable", label: t.recipes.filterCookable },
    { key: "neverTried", label: t.recipes.filterNeverTried },
    { key: "recent", label: t.recipes.filterRecent },
  ];

  const renderRecipeCard = ({
    item: { recipe, total, matched, missing, canMake, totalTime, cookCount },
  }: {
    item: RecipeCard;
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
          {canMake && total > 0 && cookCount === 0 && (
            <Text style={styles.neverTriedPill}>
              {t.recipes.filterNeverTried}
            </Text>
          )}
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
        <View style={styles.headerActions}>
          <Pressable
            onPress={() => router.push("/recipes/import")}
            style={styles.importButton}
            hitSlop={{ top: 8, bottom: 8, left: 4, right: 4 }}
          >
            <MaterialIcons name="download" size={22} color={colors.darkNavy} />
          </Pressable>
          <Pressable
            onPress={() => router.push("/recipes/new")}
            style={styles.addButton}
          >
            <MaterialIcons name="add" size={24} color={colors.white} />
          </Pressable>
        </View>
      </View>

      {recipesError ? (
        <ErrorState
          message={t.common.errors.requestFailed}
          retryLabel={t.common.errors.retry}
          onRetry={() => void refetchRecipes()}
        />
      ) : null}

      {recipeCards.length === 0 ? (
        <View style={styles.emptyState}>
          <MaterialIcons name="menu-book" size={48} color={colors.mutedGray} />
          <Text style={styles.emptyText}>{t.recipes.emptyState}</Text>
        </View>
      ) : (
        <>
          <Text style={styles.sortCaption}>
            {t.recipes.sortedByFewestMissing}
          </Text>

          {activeFilter === "all" && recentlyCooked.length > 0 ? (
            <View style={styles.recentSection}>
              <Text style={styles.recentTitle}>{t.recipes.recentlyCooked}</Text>
              <FlatList
                horizontal
                data={recentlyCooked}
                keyExtractor={(item) => item.recipe.id}
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.recentList}
                renderItem={({ item }) => (
                  <Pressable
                    onPress={() => router.push(`/recipes/${item.recipe.id}`)}
                    style={styles.recentCard}
                  >
                    {item.recipe.imageUrl ? (
                      <Image
                        source={{ uri: item.recipe.imageUrl }}
                        style={styles.recentImage}
                        resizeMode="cover"
                      />
                    ) : (
                      <View style={styles.recentImagePlaceholder}>
                        <MaterialIcons
                          name="menu-book"
                          size={24}
                          color={colors.mutedGray}
                        />
                      </View>
                    )}
                    <Text style={styles.recentCardTitle} numberOfLines={1}>
                      {item.recipe.title}
                    </Text>
                  </Pressable>
                )}
              />
            </View>
          ) : null}

          <View style={styles.chipsRow}>
            {filterOptions.map((option) => {
              const selected = activeFilter === option.key;
              return (
                <Pressable
                  key={option.key}
                  onPress={() => setActiveFilter(option.key)}
                  style={[styles.chip, selected && styles.chipSelected]}
                >
                  <Text
                    style={[
                      styles.chipText,
                      selected && styles.chipTextSelected,
                    ]}
                  >
                    {option.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          {visibleCards.length === 0 ? (
            <View style={styles.emptyState}>
              <Text style={styles.emptyText}>{t.recipes.emptyFilter}</Text>
            </View>
          ) : numColumns === 1 ? (
            <FlatList
              data={visibleCards}
              keyExtractor={(item) => item.recipe.id}
              renderItem={renderRecipeCard}
              contentContainerStyle={styles.list}
              showsVerticalScrollIndicator={false}
            />
          ) : (
            <FlatList
              data={visibleCards}
              keyExtractor={(item) => item.recipe.id}
              renderItem={renderRecipeCard}
              numColumns={2}
              columnWrapperStyle={styles.gridColumnWrapper}
              contentContainerStyle={styles.grid}
              showsVerticalScrollIndicator={false}
            />
          )}
        </>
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
  headerActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  importButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.dividerGray,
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
  neverTriedPill: {
    alignSelf: "flex-start",
    marginTop: 2,
    backgroundColor: colors.paleOrange,
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 2,
    fontSize: 10,
    fontWeight: "700",
    color: colors.vividOrange,
    overflow: "hidden",
  },
  sortCaption: {
    fontSize: 12,
    color: colors.mutedGray,
    marginBottom: 12,
  },
  recentSection: {
    marginBottom: 12,
  },
  recentTitle: {
    fontSize: 14,
    fontWeight: "700",
    color: colors.darkNavy,
    marginBottom: 8,
  },
  recentList: {
    gap: 10,
  },
  recentCard: {
    width: 110,
  },
  recentImage: {
    width: 110,
    height: 72,
    borderRadius: 12,
  },
  recentImagePlaceholder: {
    width: 110,
    height: 72,
    borderRadius: 12,
    backgroundColor: colors.paleOrange,
    alignItems: "center",
    justifyContent: "center",
  },
  recentCardTitle: {
    marginTop: 4,
    fontSize: 12,
    fontWeight: "600",
    color: colors.darkNavy,
  },
  chipsRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    marginBottom: 12,
  },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.dividerGray,
  },
  chipSelected: {
    backgroundColor: colors.vividOrange,
    borderColor: colors.vividOrange,
  },
  chipText: {
    fontSize: 12,
    fontWeight: "600",
    color: colors.darkNavy,
  },
  chipTextSelected: {
    color: colors.white,
  },
});
