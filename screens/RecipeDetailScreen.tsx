import { MaterialCommunityIcons, MaterialIcons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useState } from "react";
import {
  ActivityIndicator,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { ApiError } from "../apis/client";
import BackButton from "../components/BackButton";
import ConfirmDialog from "../components/ConfirmDialog";
import ErrorState from "../components/ErrorState";
import MissingIngredientsSheet, {
  type MissingListAmount,
} from "../components/MissingIngredientsSheet";
import { usePantryQuery } from "../hooks/queries/usePantry";
import {
  useDeleteRecipe,
  useLogCook,
  useRecipeQuery,
} from "../hooks/queries/useRecipes";
import { useCurrentShoppingListQuery } from "../hooks/queries/useShoppingLists";
import { useAddMissingToList } from "../hooks/useAddMissingToList";
import { useIngredientStatusMap } from "../hooks/useIngredientStatusMap";
import type { TranslationDictionary } from "../i18n";
import { getCookInfo } from "../lib/cookInfo";
import { formatShortDate, formatTotalTime } from "../lib/formatTime";
import { goBackOr } from "../lib/navigation";
import { showSuccess } from "../lib/toast";
import { formatEntryQuantity } from "../lib/units";
import { color, fontFamily, size, space, text } from "../theme/tokens";

const HERO_HEIGHT = 200;

type Props = {
  t: TranslationDictionary;
  recipeId: string;
};

export default function RecipeDetailScreen({ t, recipeId }: Props) {
  const router = useRouter();
  const {
    data: recipe,
    isLoading: loading,
    error,
    refetch,
  } = useRecipeQuery(recipeId);
  const { data: pantryEntries = [] } = usePantryQuery();
  const { data: currentList } = useCurrentShoppingListQuery(
    t.shoppingList.defaultName,
  );
  const shoppingListId = currentList?.id ?? null;
  const shoppingListEntries = currentList?.entries ?? [];
  const { addMissing, saving: addingMissing } =
    useAddMissingToList(shoppingListId);
  const deleteRecipeMutation = useDeleteRecipe();
  const logCookMutation = useLogCook();
  const [deleting, setDeleting] = useState(false);
  // Remembers which URL failed, so a fixed image URL (after an edit) shows.
  const [failedImageUrl, setFailedImageUrl] = useState<string | null>(null);
  const [missingModalOpen, setMissingModalOpen] = useState(false);
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);

  const ingredientStatusMap = useIngredientStatusMap(
    pantryEntries,
    shoppingListEntries,
  );

  const handleConfirmAddMissing = async (amounts: MissingListAmount[]) => {
    if (await addMissing(amounts)) {
      setMissingModalOpen(false);
      showSuccess(t.shoppingList.addedToast);
    }
  };

  const handleLogCook = async () => {
    try {
      await logCookMutation.mutateAsync(recipeId);
      showSuccess(t.recipes.cookLogged);
    } catch {
      // Reported by the global mutation toast (lib/queryClient.ts).
    }
  };

  const handleDeleteRecipe = async () => {
    setDeleteConfirmOpen(false);
    if (!recipe) return;
    setDeleting(true);
    try {
      await deleteRecipeMutation.mutateAsync(recipe.id);
      goBackOr(router, "/recipes");
    } catch {
      // Reported by the global mutation toast (lib/queryClient.ts).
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
        <View style={styles.backRow}>
          <BackButton fallbackHref="/recipes" label={t.common.back} />
        </View>
        <ActivityIndicator
          size="large"
          color={color.ink}
          style={styles.loading}
        />
      </View>
    );
  }

  // Missing id in the URL, or a deleted / someone else's recipe.
  const notFound =
    !recipeId || (error instanceof ApiError && error.status === 404);

  if (!recipe) {
    return (
      <View style={styles.container}>
        <View style={styles.backRow}>
          <BackButton fallbackHref="/recipes" label={t.common.back} />
        </View>
        {notFound || !error ? (
          <Text style={styles.error}>{t.recipes.notFound}</Text>
        ) : (
          <View style={styles.errorWrap}>
            <ErrorState
              message={t.common.errors.requestFailed}
              retryLabel={t.common.errors.retry}
              onRetry={() => void refetch()}
            />
          </View>
        )}
      </View>
    );
  }

  const totalTime = formatTotalTime(recipe.prepTimeMin, recipe.cookTimeMin);
  const cookInfo = getCookInfo(recipe);
  const matchedIngredients = recipe.ingredients.filter(
    (ri) => ingredientStatusMap[ri.ingredientId]?.inPantry,
  ).length;
  const missingRows = recipe.ingredients.filter(
    (ri) => !ingredientStatusMap[ri.ingredientId]?.inPantry,
  );
  const missingIngredients = missingRows.map(
    (ri) => ri.ingredient?.name ?? t.common.ingredientFallback,
  );
  const candidates = recipe.ingredients.filter((ri) => {
    const status = ingredientStatusMap[ri.ingredientId];
    return !status?.inPantry && !status?.inShoppingList;
  });

  return (
    <>
      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.content}
      >
        <View style={styles.backRow}>
          <BackButton fallbackHref="/recipes" label={t.common.back} />
        </View>
        {/* Hero Image */}
        <View style={styles.hero}>
          {recipe.imageUrl && recipe.imageUrl !== failedImageUrl ? (
            <Image
              source={{ uri: recipe.imageUrl }}
              style={styles.heroImage}
              onError={() => setFailedImageUrl(recipe.imageUrl ?? null)}
              resizeMode="cover"
            />
          ) : (
            <View style={styles.heroPlaceholder}>
              <MaterialIcons
                name="menu-book"
                size={64}
                color={color.inkMuted}
              />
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
                  <Text style={styles.categoryBadgeText}>
                    {recipe.category.name}
                  </Text>
                </View>
              )}
            </View>
          </View>

          {/* Meta: Time, Servings */}
          <View style={styles.meta}>
            {totalTime && (
              <View style={styles.metaItem}>
                <MaterialCommunityIcons
                  name="clock-outline"
                  size={16}
                  color={color.inkMuted}
                />
                <Text style={styles.metaText}>{totalTime}</Text>
              </View>
            )}
            <View style={styles.metaItem}>
              <MaterialCommunityIcons
                name="account-group-outline"
                size={16}
                color={color.inkMuted}
              />
              <Text style={styles.metaText}>
                {t.common.servings}: {recipe.servings}
              </Text>
            </View>
            {cookInfo.lastCookedAt && (
              <View style={styles.metaItem}>
                <MaterialCommunityIcons
                  name="history"
                  size={16}
                  color={color.inkMuted}
                />
                <Text style={styles.metaText}>
                  {t.recipes.lastCooked.replace(
                    "{when}",
                    formatShortDate(cookInfo.lastCookedAt, t.locale),
                  )}
                </Text>
              </View>
            )}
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
              <View style={styles.matchRow}>
                <Text style={styles.sectionTitle}>
                  {t.recipes.matchStatus
                    .replace("{matched}", String(matchedIngredients))
                    .replace("{total}", String(recipe.ingredients.length))}
                </Text>
                {missingRows.length > 0 && (
                  <Pressable
                    onPress={() => setMissingModalOpen(true)}
                    accessibilityRole="button"
                    hitSlop={6}
                    style={styles.whatsMissingButton}
                  >
                    <Text style={styles.whatsMissingText}>
                      {t.recipes.whatsMissing}
                    </Text>
                  </Pressable>
                )}
              </View>
              {missingIngredients.length > 0 && (
                <Text style={styles.missingText}>
                  {t.recipes.missingPrefix}
                  {missingIngredients.join(", ")}
                </Text>
              )}
              {matchedIngredients === recipe.ingredients.length &&
                recipe.ingredients.length > 0 && (
                  <Text style={styles.canMakeText}>{t.recipes.canMake}</Text>
                )}
            </View>
            <View style={styles.ingredientsList}>
              {recipe.ingredients.length === 0 ? (
                <Text style={styles.noSteps}>{t.recipes.noIngredients}</Text>
              ) : (
                recipe.ingredients.map((ri) => {
                  const quantityText = formatEntryQuantity(
                    ri.quantity,
                    ri.unit,
                    { qb: t.units.qb, times: t.units.times },
                  );
                  const noteText = ri.note ? ` · ${ri.note}` : "";
                  return (
                    <View key={ri.id} style={styles.ingredientRow}>
                      <View style={styles.ingredientInfo}>
                        <Text style={styles.ingredientName}>
                          {ri.ingredient?.name ?? t.common.ingredientFallback}
                        </Text>
                        <Text style={styles.ingredientQuantity}>
                          {quantityText}
                          {noteText}
                        </Text>
                      </View>
                    </View>
                  );
                })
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
            {candidates.length > 0 && (
              <Pressable
                onPress={() => setMissingModalOpen(true)}
                style={styles.actionButton}
              >
                <Text style={styles.actionButtonText}>
                  {t.recipes.addMissing}
                </Text>
              </Pressable>
            )}
            <Pressable
              onPress={handleLogCook}
              style={styles.actionButtonSecondary}
              disabled={logCookMutation.isPending}
            >
              <Text style={styles.actionButtonTextSecondary}>
                {logCookMutation.isPending
                  ? t.common.saving
                  : t.recipes.cookedIt}
              </Text>
            </Pressable>
            <Pressable
              onPress={handleEditPress}
              style={styles.actionButtonSecondary}
            >
              <Text style={styles.actionButtonTextSecondary}>
                {t.recipes.editRecipe}
              </Text>
            </Pressable>
            <Pressable
              onPress={() => setDeleteConfirmOpen(true)}
              style={styles.actionButtonDestructive}
              disabled={deleting}
            >
              <Text style={styles.actionButtonTextDestructive}>
                {deleting ? t.common.saving : t.recipes.deleteRecipe}
              </Text>
            </Pressable>
          </View>
        </View>
      </ScrollView>

      <MissingIngredientsSheet
        visible={missingModalOpen}
        t={t}
        title={t.recipes.whatsMissing}
        subtitle={recipe.title}
        items={missingRows}
        isOnList={(id) => !!ingredientStatusMap[id]?.inShoppingList}
        saving={addingMissing}
        onClose={() => setMissingModalOpen(false)}
        onConfirm={handleConfirmAddMissing}
      />

      <ConfirmDialog
        visible={deleteConfirmOpen}
        message={t.recipes.deleteConfirm.replace("{name}", recipe.title)}
        cancelLabel={t.common.cancel}
        confirmLabel={t.recipes.deleteConfirmAction}
        onCancel={() => setDeleteConfirmOpen(false)}
        onConfirm={() => void handleDeleteRecipe()}
      />
    </>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: color.ground,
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
  backRow: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 8,
  },
  hero: {
    height: HERO_HEIGHT,
    width: "100%",
    backgroundColor: color.tint,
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
    backgroundColor: color.tint,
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
    ...text.title,
    color: color.ink,
  },
  categoryBadge: {
    alignSelf: "flex-start",
    backgroundColor: color.ink,
    borderRadius: 16,
    paddingHorizontal: 12,
    paddingVertical: 4,
  },
  categoryBadgeText: {
    fontSize: 13,
    fontFamily: fontFamily.semibold,
    color: color.onAccent,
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
    color: color.ink,
    fontFamily: fontFamily.regular,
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
    fontFamily: fontFamily.bold,
    color: color.ink,
  },
  missingText: {
    fontSize: 13,
    color: color.ink,
    fontFamily: fontFamily.medium,
  },
  matchRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    justifyContent: "space-between",
    rowGap: space.xs,
    columnGap: space.sm,
  },
  // A text link, not a button: it lines up with the ingredient count.
  whatsMissingButton: {
    alignSelf: "flex-start",
  },
  whatsMissingText: {
    fontSize: 13,
    color: color.ink,
    fontFamily: fontFamily.semibold,
    textDecorationLine: "underline",
  },
  canMakeText: {
    fontSize: 13,
    color: color.success,
    fontFamily: fontFamily.bold,
  },
  description: {
    fontSize: 14,
    color: color.ink,
    lineHeight: 20,
    fontFamily: fontFamily.regular,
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
    borderBottomColor: color.line,
  },
  ingredientInfo: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  ingredientName: {
    fontSize: 14,
    fontFamily: fontFamily.medium,
    color: color.ink,
  },
  ingredientQuantity: {
    fontSize: 13,
    color: color.inkMuted,
    fontFamily: fontFamily.regular,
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
    fontFamily: fontFamily.bold,
    color: color.ink,
    minWidth: 24,
    marginTop: 2,
  },
  stepText: {
    fontSize: 14,
    color: color.ink,
    lineHeight: 20,
    flex: 1,
    fontFamily: fontFamily.regular,
  },
  noSteps: {
    fontSize: 14,
    color: color.inkMuted,
    fontStyle: "italic",
    textAlign: "center",
    paddingVertical: 16,
    fontFamily: fontFamily.regular,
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
    backgroundColor: color.accent,
    alignItems: "center",
  },
  actionButtonText: {
    fontSize: 14,
    fontFamily: fontFamily.semibold,
    color: color.onAccent,
  },
  actionButtonSecondary: {
    flex: 1,
    minWidth: 140,
    paddingVertical: 12,
    borderRadius: 10,
    backgroundColor: color.tint,
    alignItems: "center",
    borderWidth: size.border,
    borderColor: color.ink,
  },
  actionButtonTextSecondary: {
    fontSize: 14,
    fontFamily: fontFamily.semibold,
    color: color.ink,
  },
  actionButtonDestructive: {
    flex: 1,
    minWidth: 140,
    paddingVertical: 12,
    borderRadius: 10,
    backgroundColor: "transparent",
    alignItems: "center",
    borderWidth: 1,
    borderColor: color.ink,
  },
  actionButtonTextDestructive: {
    fontSize: 14,
    fontFamily: fontFamily.semibold,
    color: color.ink,
  },
  error: {
    textAlign: "center",
    marginTop: 40,
    color: color.inkMuted,
  },
  errorWrap: {
    paddingHorizontal: space.lg,
  },
});
