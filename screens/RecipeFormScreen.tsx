import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useQueryClient } from "@tanstack/react-query";
import { Image } from "expo-image";
import { useRouter } from "expo-router";
import { useEffect, useRef, useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from "react-native";
import { createIngredient, type Ingredient } from "../apis/ingredients";
import BackButton from "../components/BackButton";
import IngredientModal from "../components/IngredientModal";
import IngredientTypeahead from "../components/IngredientTypeahead";
import LoadingState from "../components/LoadingState";
import UnitPicker from "../components/UnitPicker";
import {
  useCategoriesQuery,
  useCreateCategory,
} from "../hooks/queries/useCategories";
import {
  ingredientKeys,
  useIngredientsQuery,
} from "../hooks/queries/useIngredients";
import {
  useCreateRecipe,
  useRecipeQuery,
  useUpdateRecipe,
} from "../hooks/queries/useRecipes";
import { useIngredientCreateSheet } from "../hooks/useIngredientCreateSheet";
import type { TranslationDictionary } from "../i18n";
import { normalizeIngredientPayload } from "../lib/ingredientForm";
import { goBackOr } from "../lib/navigation";
import { normalizeName } from "../lib/normalizeName";
import { showApiError, showError } from "../lib/toast";
import { makeStyles, useTheme } from "../theme/ThemeProvider";
import { radius, size, space, text } from "../theme/tokens";

type Mode = "create" | "edit";

type Props = {
  t: TranslationDictionary;
  mode: Mode;
  recipeId?: string;
};

type StepInput = {
  id?: string;
  text: string;
};

type IngredientRow = {
  key: string;
  ingredientId: string | null;
  name: string;
  unit: string | null;
  quantity: string;
  note: string;
};

export default function RecipeFormScreen({ t, mode, recipeId }: Props) {
  const styles = useStyles();
  const { color } = useTheme();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { data: categories = [] } = useCategoriesQuery("RECIPE");
  const { data: ingredientCatalog = [] } = useIngredientsQuery();
  const { data: editingRecipe, isLoading: recipeLoading } = useRecipeQuery(
    mode === "edit" ? (recipeId ?? "") : "",
  );
  const createRecipeMutation = useCreateRecipe();
  const updateRecipeMutation = useUpdateRecipe();
  const createCategoryMutation = useCreateCategory();
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [prepTimeMin, setPrepTimeMin] = useState("");
  const [cookTimeMin, setCookTimeMin] = useState("");
  const [servings, setServings] = useState("2");
  const [categoryId, setCategoryId] = useState<string | undefined>(undefined);
  const [showCategoryModal, setShowCategoryModal] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState("");
  const [steps, setSteps] = useState<StepInput[]>([{ text: "" }]);
  const [recipeIngredients, setRecipeIngredients] = useState<IngredientRow[]>([
    {
      key: "row-0",
      ingredientId: null,
      name: "",
      unit: null,
      quantity: "",
      note: "",
    },
  ]);
  const [pendingIngredientRowKey, setPendingIngredientRowKey] = useState<
    string | null
  >(null);
  const nextIngredientRowKey = useRef(1);
  const [loading, setLoading] = useState(mode === "edit");
  const [saving, setSaving] = useState(false);
  const [imageError, setImageError] = useState(false);
  const {
    createForm,
    setCreateForm,
    createSheetOpen,
    submittingIngredient,
    setSubmittingIngredient,
    resetCreateSheet,
    openCreateSheet,
  } = useIngredientCreateSheet();

  // Populate form once the recipe query resolves (edit mode)
  useEffect(() => {
    if (mode === "edit" && !recipeLoading && !editingRecipe) {
      setLoading(false);
    }
  }, [mode, recipeLoading, editingRecipe]);

  useEffect(() => {
    if (mode !== "edit" || !editingRecipe) {
      if (mode !== "edit") {
        setLoading(false);
      }
      return;
    }
    const recipe = editingRecipe;
    setTitle(recipe.title);
    setDescription(recipe.description ?? "");
    setImageUrl(recipe.imageUrl ?? "");
    setPrepTimeMin(recipe.prepTimeMin?.toString() ?? "");
    setCookTimeMin(recipe.cookTimeMin?.toString() ?? "");
    setServings(recipe.servings.toString());
    setCategoryId(recipe.categoryId ?? undefined);
    setSteps(recipe.steps.map((s) => ({ id: s.id, text: s.text })));
    const loadedIngredients = recipe.ingredients.map((ri, index) => ({
      key: `row-${index}`,
      ingredientId: ri.ingredientId,
      name: ri.ingredient?.name ?? "",
      unit: ri.unit ?? null,
      quantity: ri.quantity != null ? String(ri.quantity) : "",
      note: ri.note ?? "",
    }));
    setRecipeIngredients(
      loadedIngredients.length > 0
        ? loadedIngredients
        : [
            {
              key: "row-0",
              ingredientId: null,
              name: "",
              unit: null,
              quantity: "",
              note: "",
            },
          ],
    );
    nextIngredientRowKey.current = loadedIngredients.length + 1;
    setLoading(false);
  }, [mode, editingRecipe]);

  const handleAddStep = () => {
    setSteps((prev) => [...prev, { text: "" }]);
  };

  const handleRemoveStep = (index: number) => {
    if (steps.length <= 1) return;
    setSteps((prev) => prev.filter((_, i) => i !== index));
  };

  const handleStepTextChange = (index: number, text: string) => {
    setSteps((prev) => {
      const next = [...prev];
      next[index] = { ...next[index], text };
      return next;
    });
  };

  const handleAddIngredientRow = () => {
    const key = `row-${nextIngredientRowKey.current++}`;
    setRecipeIngredients((prev) => [
      ...prev,
      { key, ingredientId: null, name: "", unit: null, quantity: "", note: "" },
    ]);
  };

  const handleRemoveIngredientRow = (key: string) => {
    setRecipeIngredients((prev) => prev.filter((row) => row.key !== key));
  };

  const handleIngredientNameChange = (key: string, name: string) => {
    setRecipeIngredients((prev) =>
      prev.map((row) =>
        row.key === key ? { ...row, name, ingredientId: null } : row,
      ),
    );
  };

  const handleIngredientSelect = (key: string, ingredient: Ingredient) => {
    setRecipeIngredients((prev) =>
      prev.map((row) =>
        row.key === key
          ? {
              ...row,
              ingredientId: ingredient.id,
              name: ingredient.name,
            }
          : row,
      ),
    );
  };

  const handleIngredientQuantityChange = (key: string, quantity: string) => {
    setRecipeIngredients((prev) =>
      prev.map((row) => (row.key === key ? { ...row, quantity } : row)),
    );
  };

  const handleIngredientUnitChange = (key: string, unit: string | null) => {
    setRecipeIngredients((prev) =>
      prev.map((row) => (row.key === key ? { ...row, unit } : row)),
    );
  };

  const handleIngredientNoteChange = (key: string, note: string) => {
    setRecipeIngredients((prev) =>
      prev.map((row) => (row.key === key ? { ...row, note } : row)),
    );
  };

  const handleCreateIngredientForRow = (key: string, name: string) => {
    setPendingIngredientRowKey(key);
    openCreateSheet(name);
  };

  const handleSubmitCreateIngredient = async () => {
    if (!createForm.name.trim()) {
      return;
    }

    setSubmittingIngredient(true);

    try {
      const payload = normalizeIngredientPayload(createForm);
      const createdIngredient = await createIngredient(payload);
      void queryClient.invalidateQueries({ queryKey: ingredientKeys.all });
      if (pendingIngredientRowKey) {
        handleIngredientSelect(pendingIngredientRowKey, createdIngredient);
      }
      setPendingIngredientRowKey(null);
      resetCreateSheet();
    } catch (error) {
      const existingIngredient = ingredientCatalog.find(
        (ingredient) =>
          normalizeName(ingredient.name) === normalizeName(createForm.name),
      );

      if (existingIngredient) {
        if (pendingIngredientRowKey) {
          handleIngredientSelect(pendingIngredientRowKey, existingIngredient);
        }
        setPendingIngredientRowKey(null);
        resetCreateSheet();
        return;
      }

      showApiError(error, t.common.errors.requestFailed);
    } finally {
      setSubmittingIngredient(false);
    }
  };

  const handleSubmit = async () => {
    if (!title.trim()) return;

    // Untouched rows (the form starts with one blank ingredient and one
    // blank step) are dropped, not treated as errors: a steps-only recipe
    // used to fail silently on the blank ingredient row.
    const filledSteps = steps
      .map((step) => step.text.trim())
      .filter((text) => text.length > 0);
    const filledIngredients = recipeIngredients.filter(
      (row) =>
        row.ingredientId !== null ||
        row.name.trim() !== "" ||
        row.quantity.trim() !== "" ||
        row.note.trim() !== "" ||
        row.unit !== null,
    );

    if (filledSteps.length === 0) {
      showError(t.recipes.errorStepsRequired);
      return;
    }
    if (filledIngredients.some((row) => !row.ingredientId)) {
      showError(t.recipes.errorIngredientUnlinked);
      return;
    }
    if (
      filledIngredients.some((row) => {
        const trimmed = row.quantity.trim();
        if (!trimmed) {
          return row.unit !== null;
        }
        const quantity = Number(trimmed.replace(",", "."));
        return !Number.isFinite(quantity) || quantity <= 0;
      })
    ) {
      showError(t.recipes.errorIngredientQuantity);
      return;
    }
    if (
      [prepTimeMin, cookTimeMin, servings].some(
        (value) => value.trim() !== "" && !/^\d+$/.test(value.trim()),
      ) ||
      servings.trim() === "0"
    ) {
      showError(t.recipes.errorWholeNumbers);
      return;
    }

    setSaving(true);
    try {
      // Empty optional fields go out as null, not undefined: the PATCH reads
      // undefined as "keep", so an edit could never clear them.
      const payload = {
        title: title.trim(),
        description: description.trim() || null,
        imageUrl: imageUrl.trim() || null,
        prepTimeMin: prepTimeMin ? parseInt(prepTimeMin, 10) : null,
        cookTimeMin: cookTimeMin ? parseInt(cookTimeMin, 10) : null,
        servings: parseInt(servings, 10) || 2,
        categoryId: categoryId || null,
        steps: filledSteps.map((text) => ({ text })),
        ingredients: filledIngredients.map((row) => {
          const trimmed = row.quantity.trim();
          return {
            ingredientId: row.ingredientId as string,
            quantity: trimmed ? Number(trimmed.replace(",", ".")) : null,
            unit: row.unit,
            note: row.note.trim() || null,
          };
        }),
      };

      if (mode === "create") {
        await createRecipeMutation.mutateAsync(payload);
      } else if (recipeId) {
        await updateRecipeMutation.mutateAsync({ id: recipeId, payload });
      }
      goBackOr(router, "/recipes");
    } catch {
      // Reported by the global mutation toast (lib/queryClient.ts).
    } finally {
      setSaving(false);
    }
  };

  const handleSelectCategory = (id: string | null) => {
    setCategoryId(id ?? undefined);
    setNewCategoryName("");
    setShowCategoryModal(false);
  };

  const handleCreateCategory = async () => {
    if (!newCategoryName.trim()) return;
    try {
      const cat = await createCategoryMutation.mutateAsync({
        name: newCategoryName.trim(),
        type: "RECIPE",
      });
      setCategoryId(cat.id);
      setNewCategoryName("");
      setShowCategoryModal(false);
    } catch (error) {
      // Category hooks opt out of the global toast (the settings list shows
      // its errors inline), so report it here.
      showApiError(error, t.common.errors.requestFailed);
    }
  };

  if (loading) {
    return (
      <View style={styles.container}>
        <View style={styles.backRow}>
          <BackButton fallbackHref="/recipes" label={t.common.back} />
        </View>
        <LoadingState label={t.common.loading} />
      </View>
    );
  }

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === "ios" ? "padding" : "height"}
      keyboardVerticalOffset={20}
    >
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.form}>
          <BackButton fallbackHref="/recipes" label={t.common.back} />
          {/* Image Preview */}
          {(imageUrl || imageError) && (
            <View style={styles.imagePreview}>
              {imageUrl && !imageError ? (
                <Image
                  source={{ uri: imageUrl }}
                  style={styles.imagePreviewImg}
                  contentFit="cover"
                />
              ) : (
                <View style={styles.imagePlaceholder}>
                  <MaterialCommunityIcons
                    name="image"
                    size={32}
                    color={color.inkMuted}
                  />
                </View>
              )}
            </View>
          )}

          {/* Title */}
          <Text style={styles.label}>{t.common.name} *</Text>
          <TextInput
            style={styles.input}
            value={title}
            onChangeText={setTitle}
            placeholder={t.recipes.titlePlaceholder}
            placeholderTextColor={color.inkPlaceholder}
            autoCapitalize="words"
            autoCorrect={false}
          />

          {/* Description */}
          <Text style={styles.label}>{t.recipes.description}</Text>
          <TextInput
            style={[styles.input, styles.inputMultiline]}
            value={description}
            onChangeText={setDescription}
            placeholder={t.recipes.descriptionPlaceholder}
            placeholderTextColor={color.inkPlaceholder}
            multiline
            numberOfLines={3}
            autoCapitalize="sentences"
          />

          {/* Image URL */}
          <Text style={styles.label}>{t.recipes.imageUrl}</Text>
          <TextInput
            style={styles.input}
            value={imageUrl}
            onChangeText={(text) => {
              setImageUrl(text);
              setImageError(false);
            }}
            placeholder="https://example.com/image.jpg"
            placeholderTextColor={color.inkPlaceholder}
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="url"
          />

          {/* Times & Servings */}
          <View style={styles.row}>
            <View style={styles.halfInput}>
              <Text style={styles.label}>{t.recipes.prepTime}</Text>
              <TextInput
                style={styles.input}
                value={prepTimeMin}
                onChangeText={setPrepTimeMin}
                placeholder="20"
                placeholderTextColor={color.inkPlaceholder}
                keyboardType="numeric"
              />
            </View>
            <View style={styles.halfInput}>
              <Text style={styles.label}>{t.recipes.cookTime}</Text>
              <TextInput
                style={styles.input}
                value={cookTimeMin}
                onChangeText={setCookTimeMin}
                placeholder="45"
                placeholderTextColor={color.inkPlaceholder}
                keyboardType="numeric"
              />
            </View>
          </View>
          <Text style={styles.label}>{t.common.servings}</Text>
          <TextInput
            style={styles.input}
            value={servings}
            onChangeText={setServings}
            placeholder="2"
            placeholderTextColor={color.inkPlaceholder}
            keyboardType="numeric"
          />

          {/* Category */}
          <Text style={styles.label}>{t.recipes.category}</Text>
          <Pressable
            accessibilityRole="button"
            style={styles.categoryInput}
            onPress={() => setShowCategoryModal(true)}
          >
            <Text
              style={
                categoryId
                  ? styles.categoryInputText
                  : styles.categoryInputPlaceholder
              }
            >
              {categoryId
                ? (categories.find((c) => c.id === categoryId)?.name ?? "")
                : t.common.uncategorized}
            </Text>
            <MaterialCommunityIcons
              name="chevron-right"
              size={20}
              color={color.inkMuted}
            />
          </Pressable>

          {/* Ingredients */}
          <View style={styles.stepsSection}>
            <View style={styles.stepsHeader}>
              <Text style={styles.sectionTitle}>{t.recipes.ingredients}</Text>
              <Pressable
                accessibilityRole="button"
                onPress={handleAddIngredientRow}
                style={styles.addStepButton}
              >
                <MaterialCommunityIcons
                  name="plus"
                  size={20}
                  color={color.ink}
                />
                <Text style={styles.addStepButtonText}>
                  {t.recipes.addIngredient}
                </Text>
              </Pressable>
            </View>
            <View style={styles.stepsList}>
              {recipeIngredients.length === 0 ? (
                <Text style={styles.emptyIngredients}>
                  {t.recipes.noIngredients}
                </Text>
              ) : (
                recipeIngredients.map((row) => {
                  const selectedIds = recipeIngredients
                    .map((item) => item.ingredientId)
                    .filter((id): id is string => id !== null);

                  return (
                    <View key={row.key} style={styles.ingredientItem}>
                      <IngredientTypeahead
                        t={t}
                        ingredients={ingredientCatalog}
                        value={row.name}
                        onChangeText={(text) =>
                          handleIngredientNameChange(row.key, text)
                        }
                        onSelect={(ingredient) =>
                          handleIngredientSelect(row.key, ingredient)
                        }
                        onCreate={(name) =>
                          handleCreateIngredientForRow(row.key, name)
                        }
                        excludeIds={selectedIds}
                        context="recipe"
                        maxResults={5}
                      />
                      <View style={styles.ingredientRow}>
                        <TextInput
                          style={styles.quantityInput}
                          value={row.quantity}
                          onChangeText={(text) =>
                            handleIngredientQuantityChange(row.key, text)
                          }
                          placeholder={t.units.quantityOptional}
                          placeholderTextColor={color.inkPlaceholder}
                          keyboardType="decimal-pad"
                        />
                        <TextInput
                          style={styles.noteInput}
                          value={row.note}
                          onChangeText={(text) =>
                            handleIngredientNoteChange(row.key, text)
                          }
                          placeholder={t.units.notePlaceholder}
                          placeholderTextColor={color.inkPlaceholder}
                        />
                        <Pressable
                          accessibilityRole="button"
                          accessibilityLabel={t.common.remove}
                          onPress={() => handleRemoveIngredientRow(row.key)}
                          style={styles.removeStep}
                        >
                          <MaterialCommunityIcons
                            name="close"
                            size={20}
                            color={color.ink}
                          />
                        </Pressable>
                      </View>
                      <View style={styles.unitPickerWrap}>
                        <UnitPicker
                          value={row.unit}
                          onSelect={(unit) =>
                            handleIngredientUnitChange(row.key, unit)
                          }
                          t={t}
                        />
                      </View>
                    </View>
                  );
                })
              )}
            </View>
          </View>

          {/* Steps */}
          <View style={styles.stepsSection}>
            <View style={styles.stepsHeader}>
              <Text style={styles.sectionTitle}>{t.recipes.steps}</Text>
              <Pressable
                accessibilityRole="button"
                onPress={handleAddStep}
                style={styles.addStepButton}
              >
                <MaterialCommunityIcons
                  name="plus"
                  size={20}
                  color={color.ink}
                />
                <Text style={styles.addStepButtonText}>
                  {t.recipes.addStep}
                </Text>
              </Pressable>
            </View>
            <View style={styles.stepsList}>
              {steps.map((step, index) => (
                <View key={step.id ?? `step-${index}`} style={styles.stepItem}>
                  <TextInput
                    style={styles.stepInput}
                    value={step.text}
                    onChangeText={(text) => handleStepTextChange(index, text)}
                    placeholder={`${index + 1}. ${t.recipes.stepPlaceholder}`}
                    placeholderTextColor={color.inkPlaceholder}
                    autoCapitalize="sentences"
                    multiline
                    numberOfLines={2}
                  />
                  {steps.length > 1 && (
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={t.common.remove}
                      onPress={() => handleRemoveStep(index)}
                      style={styles.removeStep}
                    >
                      <MaterialCommunityIcons
                        name="close"
                        size={20}
                        color={color.ink}
                      />
                    </Pressable>
                  )}
                </View>
              ))}
            </View>
          </View>
        </View>

        {/* Submit Buttons */}
        <View style={styles.submitButtons}>
          <Pressable
            accessibilityRole="button"
            onPress={() => goBackOr(router, "/recipes")}
            style={styles.cancelButton}
          >
            <Text style={styles.cancelButtonText}>{t.common.close}</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            onPress={handleSubmit}
            style={styles.submitButton}
            disabled={saving || !title.trim()}
          >
            <Text style={styles.submitButtonText}>
              {saving
                ? t.common.saving
                : mode === "create"
                  ? t.recipes.createRecipe
                  : t.recipes.saveRecipe}
            </Text>
          </Pressable>
        </View>
      </ScrollView>

      {/* Category Modal */}
      {showCategoryModal && (
        <View style={styles.modalOverlay}>
          <View style={styles.modal}>
            <Text style={styles.modalTitle}>{t.recipes.category}</Text>
            {/* Pick an existing recipe category or none; create below. */}
            <ScrollView
              style={styles.categoryList}
              keyboardShouldPersistTaps="handled"
            >
              {[{ id: null, name: t.common.uncategorized }, ...categories].map(
                (option) => {
                  const selected = (categoryId ?? null) === option.id;
                  return (
                    <Pressable
                      key={option.id ?? "none"}
                      onPress={() => handleSelectCategory(option.id)}
                      style={[
                        styles.categoryOption,
                        selected && styles.categoryOptionSelected,
                      ]}
                      accessibilityRole="button"
                      accessibilityState={{ selected }}
                    >
                      <Text style={styles.categoryInputText}>
                        {option.name}
                      </Text>
                      {selected ? (
                        <MaterialCommunityIcons
                          name="check"
                          size={20}
                          color={color.ink}
                        />
                      ) : null}
                    </Pressable>
                  );
                },
              )}
            </ScrollView>
            <TextInput
              style={styles.input}
              value={newCategoryName}
              onChangeText={setNewCategoryName}
              placeholder={t.recipes.newCategoryPlaceholder}
              placeholderTextColor={color.inkPlaceholder}
              autoCapitalize="words"
            />
            <View style={styles.modalButtons}>
              <Pressable
                accessibilityRole="button"
                onPress={() => setShowCategoryModal(false)}
                style={styles.cancelButton}
              >
                <Text style={styles.cancelButtonText}>{t.common.close}</Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                onPress={handleCreateCategory}
                style={styles.submitButton}
                disabled={!newCategoryName.trim()}
              >
                <Text style={styles.submitButtonText}>
                  {t.common.createIngredient}
                </Text>
              </Pressable>
            </View>
          </View>
        </View>
      )}

      {/* Create-ingredient sheet */}
      <IngredientModal
        visible={createSheetOpen}
        mode="create"
        form={createForm}
        onChangeField={(field, value) =>
          setCreateForm((current) => ({ ...current, [field]: value }))
        }
        onClose={() => {
          resetCreateSheet();
          setPendingIngredientRowKey(null);
        }}
        onSubmit={handleSubmitCreateIngredient}
        submitting={submittingIngredient}
        t={t}
      />
    </KeyboardAvoidingView>
  );
}

const useStyles = makeStyles((color) => ({
  container: {
    flex: 1,
    backgroundColor: color.ground,
  },
  loading: {
    textAlign: "center",
    marginTop: space.xxl,
    color: color.inkMuted,
  },
  scrollContent: {
    paddingBottom: space.xxl,
  },
  backRow: {
    paddingHorizontal: space.lg,
    paddingTop: space.lg,
  },
  form: {
    paddingHorizontal: space.lg,
    paddingTop: space.lg,
    gap: space.lg,
  },
  imagePreview: {
    height: 160,
    borderRadius: radius.md,
    overflow: "hidden",
    backgroundColor: color.tint,
  },
  imagePreviewImg: {
    width: "100%",
    height: "100%",
  },
  imagePlaceholder: {
    width: "100%",
    height: "100%",
    alignItems: "center",
    justifyContent: "center",
  },
  label: {
    ...text.label,
    color: color.ink,
  },
  input: {
    ...text.body,
    backgroundColor: color.ground,
    borderWidth: size.border,
    borderColor: color.controlBorder,
    borderRadius: radius.md,
    paddingHorizontal: space.md,
    paddingVertical: space.sm,
    color: color.ink,
  },
  inputMultiline: {
    minHeight: 80,
    textAlignVertical: "top",
  },
  row: {
    flexDirection: "row",
    gap: space.md,
  },
  halfInput: {
    flex: 1,
    // Same label-to-input gap as the rest of the form.
    gap: space.lg,
  },
  categoryInput: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    backgroundColor: color.ground,
    borderWidth: size.border,
    borderColor: color.controlBorder,
    borderRadius: radius.md,
    paddingHorizontal: space.md,
    paddingVertical: space.sm,
  },
  categoryInputText: {
    ...text.body,
    color: color.ink,
  },
  categoryInputPlaceholder: {
    ...text.body,
    color: color.inkMuted,
  },
  categoryList: {
    maxHeight: 240,
  },
  categoryOption: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 10,
  },
  categoryOptionSelected: {
    backgroundColor: color.tint,
  },
  stepsSection: {
    gap: space.md,
  },
  stepsHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  sectionTitle: {
    ...text.heading,
    color: color.ink,
  },
  addStepButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.xs,
    paddingVertical: space.sm,
    paddingHorizontal: space.sm,
    borderRadius: radius.sm,
    backgroundColor: color.tint,
  },
  addStepButtonText: {
    ...text.label,
    color: color.ink,
  },
  stepsList: {
    gap: space.sm,
  },
  stepItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.sm,
    backgroundColor: color.ground,
    borderWidth: size.hairline,
    borderColor: color.line,
    borderRadius: radius.md,
    paddingHorizontal: space.sm,
    paddingVertical: space.sm,
  },
  stepInput: {
    ...text.body,
    flex: 1,
    color: color.ink,
  },
  removeStep: {
    padding: space.xs,
  },
  ingredientItem: {
    backgroundColor: color.ground,
    borderWidth: size.hairline,
    borderColor: color.line,
    borderRadius: radius.md,
    paddingHorizontal: space.sm,
    paddingVertical: space.sm,
  },
  ingredientRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.sm,
  },
  ingredientInput: {
    ...text.body,
    flex: 1,
    color: color.ink,
  },
  quantityInput: {
    ...text.body,
    width: 110,
    color: color.ink,
    textAlign: "center",
    backgroundColor: color.ground,
    borderWidth: size.border,
    borderColor: color.controlBorder,
    borderRadius: radius.sm,
    paddingHorizontal: space.sm,
    paddingVertical: space.sm,
  },
  noteInput: {
    ...text.body,
    flex: 1,
    color: color.ink,
    backgroundColor: color.ground,
    borderWidth: size.border,
    borderColor: color.controlBorder,
    borderRadius: radius.sm,
    paddingHorizontal: space.sm,
    paddingVertical: space.sm,
  },
  unitPickerWrap: {
    marginTop: space.sm,
  },
  suggestions: {
    marginTop: space.sm,
    gap: space.sm,
  },
  suggestionRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderWidth: size.hairline,
    borderColor: color.line,
    borderRadius: radius.sm,
    paddingHorizontal: space.sm,
    paddingVertical: space.sm,
    backgroundColor: color.ground,
  },
  createRow: {
    borderColor: color.controlBorder,
    backgroundColor: color.tint,
  },
  suggestionName: {
    ...text.label,
    color: color.ink,
    flex: 1,
  },
  suggestionMeta: {
    ...text.caption,
    color: color.inkMuted,
  },
  emptyIngredients: {
    ...text.caption,
    color: color.inkMuted,
    fontStyle: "italic",
    textAlign: "center",
    paddingVertical: space.sm,
  },
  submitButtons: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    paddingHorizontal: space.lg,
    paddingVertical: space.lg,
    flexDirection: "row",
    justifyContent: "flex-end",
    gap: space.md,
    backgroundColor: color.ground,
    borderTopWidth: size.hairline,
    borderTopColor: color.line,
  },
  cancelButton: {
    paddingHorizontal: space.lg,
    paddingVertical: space.sm,
    borderRadius: radius.md,
    borderWidth: size.border,
    borderColor: color.controlBorder,
  },
  cancelButtonText: {
    ...text.button,
    color: color.ink,
  },
  submitButton: {
    paddingHorizontal: space.lg,
    paddingVertical: space.sm,
    borderRadius: radius.md,
    backgroundColor: color.accent,
  },
  submitButtonText: {
    ...text.button,
    color: color.onAccent,
  },
  modalOverlay: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: color.scrim,
    justifyContent: "center",
    paddingHorizontal: space.lg,
    zIndex: 10,
  },
  modal: {
    backgroundColor: color.ground,
    borderRadius: radius.lg,
    padding: space.lg,
    gap: space.md,
  },
  modalTitle: {
    ...text.heading,
    color: color.ink,
    marginBottom: space.sm,
  },
  modalButtons: {
    flexDirection: "row",
    justifyContent: "flex-end",
    gap: space.md,
    marginTop: space.sm,
  },
}));
