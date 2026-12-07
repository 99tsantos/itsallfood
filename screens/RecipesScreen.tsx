import { MaterialCommunityIcons } from "@expo/vector-icons";
import { Image } from "expo-image";
import { useRouter } from "expo-router";
import { useMemo, useState } from "react";
import {
  FlatList,
  Pressable,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import type { Recipe, RecipeIngredient } from "../apis/recipes";
import ErrorState from "../components/ErrorState";
import LoadingState from "../components/LoadingState";
import MissingIngredientsSheet, {
  type MissingListAmount,
} from "../components/MissingIngredientsSheet";
import ScreenHeader, { HeaderIconButton } from "../components/ScreenHeader";
import TintPill from "../components/TintPill";
import { usePantryQuery } from "../hooks/queries/usePantry";
import { useRecipesQuery } from "../hooks/queries/useRecipes";
import { useCurrentShoppingListQuery } from "../hooks/queries/useShoppingLists";
import { useAddMissingToList } from "../hooks/useAddMissingToList";
import { useIngredientStatusMap } from "../hooks/useIngredientStatusMap";
import type { TranslationDictionary } from "../i18n";
import { getCookInfo } from "../lib/cookInfo";
import { formatTotalTime } from "../lib/formatTime";
import { showSuccess } from "../lib/toast";
import { makeStyles, useTheme } from "../theme/ThemeProvider";
import { radius, size, space, text } from "../theme/tokens";

/** Gap between grid cards; the screen gutter is `space.lg`. */
const CARD_GAP = space.md;
const CARD_ASPECT_RATIO = 1.3;
const RECENT_STRIP_LIMIT = 5;

type RecipeFilter = "all" | "cookable" | "neverTried" | "recent";

type RecipeCard = {
  recipe: Recipe;
  total: number;
  matched: number;
  missing: RecipeIngredient[];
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
  const styles = useStyles();
  const { color } = useTheme();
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
  const shoppingListId = currentList?.id ?? null;
  const shoppingListEntries = currentList?.entries ?? [];
  const { addMissing, saving: addingMissing } =
    useAddMissingToList(shoppingListId);
  const loading = isLoading;
  const [activeFilter, setActiveFilter] = useState<RecipeFilter>("all");
  const [missingSheetId, setMissingSheetId] = useState<string | null>(null);

  // Cards fill their column exactly: two on phones, three on wide screens.
  const numColumns = width >= 900 ? 3 : 2;
  const cardWidth = Math.floor(
    (width - space.lg * 2 - CARD_GAP * (numColumns - 1)) / numColumns,
  );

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
        const missing = recipeIngredients.filter(
          (ri) => !ingredientStatusMap[ri.ingredientId]?.inPantry,
        );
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
  }, [recipes, ingredientStatusMap]);

  // The sheet reads its card from the live list, so rows added to the
  // shopping list update in place.
  const missingSheetCard = missingSheetId
    ? recipeCards.find((card) => card.recipe.id === missingSheetId)
    : undefined;

  const handleAddMissing = async (amounts: MissingListAmount[]) => {
    if (await addMissing(amounts)) {
      setMissingSheetId(null);
      showSuccess(t.shoppingList.addedToast);
    }
  };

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

  // The card body opens the recipe; "What's missing" sits below it as its
  // own button, so the two never nest. Description and servings live on the
  // recipe page.
  const renderRecipeCard = ({
    item: { recipe, total, matched, missing, canMake, totalTime, cookCount },
  }: {
    item: RecipeCard;
  }) => {
    const matchText = t.recipes.matchStatus
      .replace("{matched}", String(matched))
      .replace("{total}", String(total));
    const cookable = canMake && total > 0;
    const neverTried = cookable && cookCount === 0;
    const summary = [
      recipe.title,
      recipe.category?.name,
      totalTime,
      matchText,
      cookable ? t.recipes.canMake : null,
      neverTried ? t.recipes.filterNeverTried : null,
    ]
      .filter(Boolean)
      .join(", ");

    return (
      <View style={[styles.recipeCard, { width: cardWidth }]}>
        <Pressable
          onPress={() => router.push(`/recipes/${recipe.id}`)}
          accessibilityRole="button"
          accessibilityLabel={summary}
        >
          <View
            style={[
              styles.cardImageContainer,
              { height: cardWidth / CARD_ASPECT_RATIO },
            ]}
          >
            {recipe.imageUrl ? (
              <Image
                source={{ uri: recipe.imageUrl }}
                style={styles.cardImage}
                contentFit="cover"
              />
            ) : (
              <View style={styles.cardImagePlaceholder}>
                <MaterialCommunityIcons
                  name="book-open-variant"
                  size={32}
                  color={color.inkMuted}
                />
              </View>
            )}
            {recipe.category && (
              <TintPill
                label={recipe.category.name}
                style={styles.categoryBadge}
              />
            )}
          </View>

          <View style={styles.cardContent}>
            <Text style={styles.cardTitle} numberOfLines={2}>
              {recipe.title}
            </Text>
            <View style={styles.cardMeta}>
              {totalTime ? (
                <View style={styles.metaItem}>
                  <MaterialCommunityIcons
                    name="clock-outline"
                    size={14}
                    color={color.inkMuted}
                  />
                  <Text style={styles.metaText}>{totalTime}</Text>
                </View>
              ) : null}
              <Text style={styles.metaText}>{matchText}</Text>
            </View>
            {cookable ? (
              <View style={styles.statusRow}>
                <View style={styles.metaItem}>
                  <MaterialCommunityIcons
                    name="check-circle"
                    size={14}
                    color={color.success}
                  />
                  <Text style={styles.canMakeBadge}>{t.recipes.canMake}</Text>
                </View>
                {neverTried ? (
                  <Text style={styles.neverTriedPill}>
                    {t.recipes.filterNeverTried}
                  </Text>
                ) : null}
              </View>
            ) : null}
          </View>
        </Pressable>

        {missing.length > 0 ? (
          <Pressable
            onPress={() => setMissingSheetId(recipe.id)}
            accessibilityRole="button"
            accessibilityLabel={`${t.recipes.whatsMissing} ${recipe.title}`}
            style={({ pressed }) => [
              styles.whatsMissingButton,
              pressed && styles.whatsMissingPressed,
            ]}
          >
            <Text style={styles.whatsMissingText} numberOfLines={1}>
              {t.recipes.whatsMissing}
            </Text>
            <MaterialCommunityIcons
              name="chevron-right"
              size={18}
              color={color.ink}
            />
          </Pressable>
        ) : null}
      </View>
    );
  };

  if (loading) {
    return (
      <View style={styles.container}>
        <ScreenHeader title={t.screenTitles.recipes} />
        <LoadingState label={t.common.loading} />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <ScreenHeader
        title={t.screenTitles.recipes}
        trailing={
          <>
            <HeaderIconButton
              label={t.recipes.importTitle}
              onPress={() => router.push("/recipes/import")}
            >
              <MaterialCommunityIcons
                name="download"
                size={22}
                color={color.onBand}
              />
            </HeaderIconButton>
            <Pressable
              onPress={() => router.push("/recipes/new")}
              accessibilityRole="button"
              accessibilityLabel={t.recipes.createRecipe}
              style={styles.addButton}
            >
              <MaterialCommunityIcons
                name="plus"
                size={24}
                color={color.onAccent}
              />
            </Pressable>
          </>
        }
      />
      <View style={styles.body}>
        {recipesError ? (
          <ErrorState
            message={t.common.errors.requestFailed}
            retryLabel={t.common.errors.retry}
            onRetry={() => void refetchRecipes()}
          />
        ) : null}

        {recipeCards.length === 0 ? (
          <View style={styles.emptyState}>
            <MaterialCommunityIcons
              name="book-open-variant"
              size={48}
              color={color.inkMuted}
            />
            <Text style={styles.emptyText}>{t.recipes.emptyState}</Text>
          </View>
        ) : (
          <>
            <Text style={styles.sortCaption}>
              {t.recipes.sortedByFewestMissing}
            </Text>

            {activeFilter === "all" && recentlyCooked.length > 0 ? (
              <View style={styles.recentSection}>
                <Text style={styles.recentTitle}>
                  {t.recipes.recentlyCooked}
                </Text>
                <FlatList
                  horizontal
                  data={recentlyCooked}
                  keyExtractor={(item) => item.recipe.id}
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.recentList}
                  renderItem={({ item }) => (
                    <Pressable
                      onPress={() => router.push(`/recipes/${item.recipe.id}`)}
                      accessibilityRole="button"
                      accessibilityLabel={item.recipe.title}
                      style={styles.recentCard}
                    >
                      {item.recipe.imageUrl ? (
                        <Image
                          source={{ uri: item.recipe.imageUrl }}
                          style={styles.recentImage}
                          contentFit="cover"
                        />
                      ) : (
                        <View style={styles.recentImagePlaceholder}>
                          <MaterialCommunityIcons
                            name="book-open-variant"
                            size={24}
                            color={color.inkMuted}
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
                    accessibilityRole="button"
                    accessibilityState={{ selected }}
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
            ) : (
              <FlatList
                key={numColumns}
                data={visibleCards}
                keyExtractor={(item) => item.recipe.id}
                renderItem={renderRecipeCard}
                numColumns={numColumns}
                columnWrapperStyle={styles.gridColumnWrapper}
                contentContainerStyle={styles.grid}
                showsVerticalScrollIndicator={false}
              />
            )}
          </>
        )}
      </View>

      <MissingIngredientsSheet
        visible={missingSheetCard != null}
        t={t}
        title={missingSheetCard?.recipe.title ?? ""}
        subtitle={
          missingSheetCard
            ? t.recipes.missingCount.replace(
                "{count}",
                String(missingSheetCard.missing.length),
              )
            : null
        }
        items={missingSheetCard?.missing ?? []}
        isOnList={(id) => !!ingredientStatusMap[id]?.inShoppingList}
        saving={addingMissing}
        onClose={() => setMissingSheetId(null)}
        onConfirm={handleAddMissing}
        onOpenRecipe={() => {
          const id = missingSheetId;
          setMissingSheetId(null);
          if (id) router.push(`/recipes/${id}`);
        }}
      />
    </View>
  );
}

const useStyles = makeStyles((color) => ({
  container: {
    flex: 1,
    backgroundColor: color.ground,
  },
  body: {
    flex: 1,
    paddingHorizontal: space.lg,
    paddingTop: space.md,
  },
  addButton: {
    width: size.touch,
    height: size.touch,
    borderRadius: radius.sm,
    backgroundColor: color.accent,
    alignItems: "center",
    justifyContent: "center",
  },
  loadingContainer: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  loading: {
    color: color.inkMuted,
    textAlign: "center",
  },
  emptyState: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: space.md,
  },
  emptyText: {
    ...text.body,
    color: color.inkMuted,
    textAlign: "center",
    paddingHorizontal: space.lg,
  },
  grid: {
    paddingBottom: space.lg,
  },
  gridColumnWrapper: {
    gap: CARD_GAP,
  },
  recipeCard: {
    backgroundColor: color.ground,
    borderRadius: radius.md,
    borderWidth: size.border,
    borderColor: color.controlBorder,
    overflow: "hidden",
    marginBottom: CARD_GAP,
  },
  cardImageContainer: {
    width: "100%",
    backgroundColor: color.tint,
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
    top: space.sm,
    left: space.sm,
    maxWidth: "80%",
  },
  cardContent: {
    padding: space.sm,
    gap: space.sm,
  },
  cardTitle: {
    ...text.label,
    color: color.ink,
  },
  cardMeta: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    columnGap: space.sm,
    rowGap: space.xs,
  },
  statusRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    gap: space.sm,
  },
  metaItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 2,
  },
  metaText: {
    ...text.caption,
    color: color.inkMuted,
  },
  canMakeBadge: {
    ...text.label,
    color: color.success,
  },
  // Its own row under the card body, full width, so it is a real touch target.
  whatsMissingButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    minHeight: size.touch,
    paddingHorizontal: space.sm,
    borderTopWidth: size.hairline,
    borderTopColor: color.line,
  },
  whatsMissingPressed: {
    backgroundColor: color.tintPressed,
  },
  whatsMissingText: {
    ...text.label,
    color: color.ink,
  },
  neverTriedPill: {
    ...text.label,
    alignSelf: "flex-start",
    marginTop: 2,
    backgroundColor: color.tint,
    borderRadius: radius.sm,
    paddingHorizontal: space.sm,
    paddingVertical: 2,
    color: color.ink,
    overflow: "hidden",
  },
  sortCaption: {
    ...text.caption,
    color: color.inkMuted,
    marginBottom: space.md,
  },
  recentSection: {
    marginBottom: space.md,
  },
  recentTitle: {
    ...text.label,
    color: color.ink,
    marginBottom: space.sm,
  },
  recentList: {
    gap: space.sm,
  },
  recentCard: {
    width: 110,
  },
  recentImage: {
    width: 110,
    height: 72,
    borderRadius: radius.md,
  },
  recentImagePlaceholder: {
    width: 110,
    height: 72,
    borderRadius: radius.md,
    backgroundColor: color.tint,
    alignItems: "center",
    justifyContent: "center",
  },
  recentCardTitle: {
    ...text.label,
    marginTop: space.xs,
    color: color.ink,
  },
  chipsRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: space.sm,
    marginBottom: space.md,
  },
  chip: {
    paddingHorizontal: space.md,
    paddingVertical: space.sm,
    borderRadius: radius.sm,
    backgroundColor: color.ground,
    borderWidth: size.border,
    borderColor: color.controlBorder,
  },
  chipSelected: {
    backgroundColor: color.fill,
    borderColor: color.fill,
  },
  chipText: {
    ...text.label,
    color: color.ink,
  },
  chipTextSelected: {
    color: color.onFill,
  },
}));
