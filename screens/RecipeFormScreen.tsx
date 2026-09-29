import { MaterialIcons } from "@expo/vector-icons";
import { useEffect, useRef, useState } from "react";
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  Image,
  KeyboardAvoidingView,
  Platform,
} from "react-native";
import { createRecipe, updateRecipe, getRecipeById } from "../apis/recipes";
import {
  createIngredient,
  getIngredients,
  type Ingredient,
} from "../apis/ingredients";
import { getCategories, createCategory } from "../apis/categories";
import type { Category } from "../apis/types";
import IngredientModal from "../components/IngredientModal";
import { useIngredientCreateSheet } from "../hooks/useIngredientCreateSheet";
import { normalizeIngredientPayload } from "../lib/ingredientForm";
import { type TranslationDictionary } from "../i18n";
import { colors } from "../theme/colors";
import { useRouter } from "expo-router";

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
  unit?: string;
  quantity: string;
};

export default function RecipeFormScreen({ t, mode, recipeId }: Props) {
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [prepTimeMin, setPrepTimeMin] = useState("");
  const [cookTimeMin, setCookTimeMin] = useState("");
  const [servings, setServings] = useState("2");
  const [categoryId, setCategoryId] = useState<string | undefined>(undefined);
  const [categories, setCategories] = useState<Category[]>([]);
  const [showCategoryModal, setShowCategoryModal] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState("");
  const [steps, setSteps] = useState<StepInput[]>([{ text: "" }]);
  const [ingredientCatalog, setIngredientCatalog] = useState<Ingredient[]>([]);
  const [recipeIngredients, setRecipeIngredients] = useState<IngredientRow[]>([
    { key: "row-0", ingredientId: null, name: "", quantity: "1" },
  ]);
  const [focusedIngredientRow, setFocusedIngredientRow] = useState<
    string | null
  >(null);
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
    createSheetTranslateY,
    resetCreateSheet,
    openCreateSheet,
  } = useIngredientCreateSheet();

  // Load categories, ingredient catalog, and recipe data (for edit mode)
  useEffect(() => {
    const loadCategories = async () => {
      try {
        const catData = await getCategories("RECIPE");
        setCategories(catData);
      } catch (error) {
        console.error(error);
      }
    };
    loadCategories();

    const loadIngredientCatalog = async () => {
      try {
        const ingredientData = await getIngredients();
        setIngredientCatalog(ingredientData);
      } catch (error) {
        console.error(error);
      }
    };
    loadIngredientCatalog();

    if (mode === "edit" && recipeId) {
      const loadRecipe = async () => {
        try {
          const recipe = await getRecipeById(recipeId);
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
            unit: ri.ingredient?.unit ?? undefined,
            quantity: ri.quantity.toString(),
          }));
          setRecipeIngredients(
            loadedIngredients.length > 0
              ? loadedIngredients
              : [{ key: "row-0", ingredientId: null, name: "", quantity: "1" }],
          );
          nextIngredientRowKey.current = loadedIngredients.length + 1;
        } catch (error) {
          console.error(error);
        } finally {
          setLoading(false);
        }
      };
      loadRecipe();
    }
  }, [mode, recipeId]);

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
      { key, ingredientId: null, name: "", quantity: "1" },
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
              unit: ingredient.unit ?? undefined,
            }
          : row,
      ),
    );
    setFocusedIngredientRow(null);
  };

  const handleIngredientQuantityChange = (key: string, quantity: string) => {
    setRecipeIngredients((prev) =>
      prev.map((row) => (row.key === key ? { ...row, quantity } : row)),
    );
  };

  const getIngredientSuggestions = (row: IngredientRow): Ingredient[] => {
    const query = row.name.trim().toLowerCase();
    if (!query) {
      return [];
    }

    const selectedIds = new Set(
      recipeIngredients
        .map((item) => item.ingredientId)
        .filter((id): id is string => id !== null),
    );

    return ingredientCatalog
      .filter(
        (ingredient) =>
          ingredient.name.toLowerCase().includes(query) &&
          !selectedIds.has(ingredient.id),
      )
      .slice(0, 5);
  };

  const handleCreateIngredientForRow = (key: string, name: string) => {
    setPendingIngredientRowKey(key);
    openCreateSheet(name);
    setFocusedIngredientRow(null);
  };

  const handleSubmitCreateIngredient = async () => {
    if (!createForm.name.trim()) {
      return;
    }

    setSubmittingIngredient(true);

    try {
      const payload = normalizeIngredientPayload(createForm);
      const createdIngredient = await createIngredient(payload);
      setIngredientCatalog((currentIngredients) => [
        createdIngredient,
        ...currentIngredients.filter(
          (ingredient) => ingredient.id !== createdIngredient.id,
        ),
      ]);
      if (pendingIngredientRowKey) {
        handleIngredientSelect(pendingIngredientRowKey, createdIngredient);
      }
      setPendingIngredientRowKey(null);
      resetCreateSheet();
    } catch (error) {
      const existingIngredient = ingredientCatalog.find(
        (ingredient) =>
          ingredient.name.trim().toLowerCase() ===
          createForm.name.trim().toLowerCase(),
      );

      if (existingIngredient) {
        if (pendingIngredientRowKey) {
          handleIngredientSelect(pendingIngredientRowKey, existingIngredient);
        }
        setPendingIngredientRowKey(null);
        resetCreateSheet();
        return;
      }

      console.error(error);
    } finally {
      setSubmittingIngredient(false);
    }
  };

  const handleSubmit = async () => {
    if (!title.trim()) return;
    if (steps.some((s) => !s.text.trim())) return;
    if (recipeIngredients.some((row) => !row.ingredientId)) return;
    if (
      recipeIngredients.some((row) => {
        const quantity = parseFloat(row.quantity);
        return !Number.isFinite(quantity) || quantity <= 0;
      })
    )
      return;

    setSaving(true);
    try {
      const payload = {
        title: title.trim(),
        description: description.trim() || undefined,
        imageUrl: imageUrl.trim() || undefined,
        prepTimeMin: prepTimeMin ? parseInt(prepTimeMin, 10) : undefined,
        cookTimeMin: cookTimeMin ? parseInt(cookTimeMin, 10) : undefined,
        servings: parseInt(servings, 10) || 2,
        categoryId: categoryId || undefined,
        steps: steps.map((s) => ({ text: s.text.trim() })),
        ingredients: recipeIngredients.map((row) => ({
          ingredientId: row.ingredientId as string,
          quantity: parseFloat(row.quantity),
        })),
      };

      if (mode === "create") {
        await createRecipe(payload);
      } else if (recipeId) {
        await updateRecipe(recipeId, payload);
      }
      router.replace("/recipes");
    } catch (error) {
      console.error(error);
    } finally {
      setSaving(false);
    }
  };

  const handleCreateCategory = async () => {
    if (!newCategoryName.trim()) return;
    try {
      const cat = await createCategory({
        name: newCategoryName.trim(),
        type: "RECIPE",
      });
      setCategories((prev) => [...prev, cat]);
      setCategoryId(cat.id);
      setNewCategoryName("");
      setShowCategoryModal(false);
    } catch (error) {
      console.error(error);
    }
  };

  if (loading) {
    return (
      <View style={styles.container}>
        <Text style={styles.loading}>{t.common.loading}</Text>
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
          {/* Image Preview */}
          {(imageUrl || imageError) && (
            <View style={styles.imagePreview}>
              {imageUrl && !imageError ? (
                <Image
                  source={{ uri: imageUrl }}
                  style={styles.imagePreviewImg}
                  resizeMode="cover"
                />
              ) : (
                <View style={styles.imagePlaceholder}>
                  <MaterialIcons
                    name="image"
                    size={32}
                    color={colors.mutedGray}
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
            placeholder={t.common.examples.tomato}
            placeholderTextColor={colors.darkNavyPlaceholder}
            autoCapitalize="words"
            autoCorrect={false}
          />

          {/* Description */}
          <Text style={styles.label}>{t.recipes.description}</Text>
          <TextInput
            style={[styles.input, styles.inputMultiline]}
            value={description}
            onChangeText={setDescription}
            placeholder="Short description for recipe cards..."
            placeholderTextColor={colors.darkNavyPlaceholder}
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
            placeholderTextColor={colors.darkNavyPlaceholder}
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="url"
          />

          {/* Times & Servings */}
          <View style={styles.row}>
            <View style={styles.halfInput}>
              <Text style={styles.label}>{t.recipes.prepTime} (min)</Text>
              <TextInput
                style={styles.input}
                value={prepTimeMin}
                onChangeText={setPrepTimeMin}
                placeholder="20"
                placeholderTextColor={colors.darkNavyPlaceholder}
                keyboardType="numeric"
              />
            </View>
            <View style={styles.halfInput}>
              <Text style={styles.label}>{t.recipes.cookTime} (min)</Text>
              <TextInput
                style={styles.input}
                value={cookTimeMin}
                onChangeText={setCookTimeMin}
                placeholder="45"
                placeholderTextColor={colors.darkNavyPlaceholder}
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
            placeholderTextColor={colors.darkNavyPlaceholder}
            keyboardType="numeric"
          />

          {/* Category */}
          <Text style={styles.label}>{t.recipes.category}</Text>
          <Pressable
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
            <MaterialIcons
              name="chevron-right"
              size={20}
              color={colors.mutedGray}
            />
          </Pressable>

          {/* Ingredients */}
          <View style={styles.stepsSection}>
            <View style={styles.stepsHeader}>
              <Text style={styles.sectionTitle}>{t.recipes.ingredients}</Text>
              <Pressable
                onPress={handleAddIngredientRow}
                style={styles.addStepButton}
              >
                <MaterialIcons
                  name="add"
                  size={20}
                  color={colors.vividOrange}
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
                  const suggestions = getIngredientSuggestions(row);
                  const trimmedName = row.name.trim();
                  const showCreateOption =
                    trimmedName.length > 0 &&
                    !ingredientCatalog.some(
                      (ingredient) =>
                        ingredient.name.toLowerCase() ===
                        trimmedName.toLowerCase(),
                    );
                  const showSuggestions =
                    focusedIngredientRow === row.key && trimmedName.length > 0;

                  return (
                    <View key={row.key} style={styles.ingredientItem}>
                      <View style={styles.ingredientRow}>
                        <TextInput
                          style={styles.ingredientInput}
                          value={row.name}
                          onChangeText={(text) =>
                            handleIngredientNameChange(row.key, text)
                          }
                          onFocus={() => setFocusedIngredientRow(row.key)}
                          placeholder={t.recipes.ingredientPlaceholder}
                          placeholderTextColor={colors.darkNavyPlaceholder}
                          autoCapitalize="words"
                          autoCorrect={false}
                        />
                        <TextInput
                          style={styles.quantityInput}
                          value={row.quantity}
                          onChangeText={(text) =>
                            handleIngredientQuantityChange(row.key, text)
                          }
                          placeholder={t.recipes.quantity}
                          placeholderTextColor={colors.darkNavyPlaceholder}
                          keyboardType="decimal-pad"
                        />
                        <Pressable
                          onPress={() => handleRemoveIngredientRow(row.key)}
                          style={styles.removeStep}
                        >
                          <MaterialIcons
                            name="close"
                            size={20}
                            color={colors.vividOrange}
                          />
                        </Pressable>
                      </View>
                      {showSuggestions &&
                        (suggestions.length > 0 || showCreateOption) && (
                          <View style={styles.suggestions}>
                            {suggestions.map((ingredient) => (
                              <Pressable
                                key={ingredient.id}
                                onPress={() =>
                                  handleIngredientSelect(row.key, ingredient)
                                }
                                style={styles.suggestionRow}
                              >
                                <Text style={styles.suggestionName}>
                                  {ingredient.name}
                                </Text>
                                {ingredient.unit ? (
                                  <Text style={styles.suggestionMeta}>
                                    {ingredient.unit}
                                  </Text>
                                ) : null}
                              </Pressable>
                            ))}
                            {showCreateOption && (
                              <Pressable
                                onPress={() =>
                                  handleCreateIngredientForRow(
                                    row.key,
                                    trimmedName,
                                  )
                                }
                                style={[styles.suggestionRow, styles.createRow]}
                              >
                                <Text style={styles.suggestionName}>
                                  + {t.common.createIngredient} '{trimmedName}'
                                </Text>
                              </Pressable>
                            )}
                          </View>
                        )}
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
              <Pressable onPress={handleAddStep} style={styles.addStepButton}>
                <MaterialIcons
                  name="add"
                  size={20}
                  color={colors.vividOrange}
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
                    placeholderTextColor={colors.darkNavyPlaceholder}
                    autoCapitalize="sentences"
                    multiline
                    numberOfLines={2}
                  />
                  {steps.length > 1 && (
                    <Pressable
                      onPress={() => handleRemoveStep(index)}
                      style={styles.removeStep}
                    >
                      <MaterialIcons
                        name="close"
                        size={20}
                        color={colors.vividOrange}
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
          <Pressable onPress={() => router.back()} style={styles.cancelButton}>
            <Text style={styles.cancelButtonText}>{t.common.close}</Text>
          </Pressable>
          <Pressable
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
            <TextInput
              style={styles.input}
              value={newCategoryName}
              onChangeText={setNewCategoryName}
              placeholder="New category name..."
              placeholderTextColor={colors.darkNavyPlaceholder}
              autoCapitalize="words"
              autoFocus
            />
            <View style={styles.modalButtons}>
              <Pressable
                onPress={() => setShowCategoryModal(false)}
                style={styles.cancelButton}
              >
                <Text style={styles.cancelButtonText}>{t.common.close}</Text>
              </Pressable>
              <Pressable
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
        sheetTranslateY={createSheetTranslateY}
      />
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.offWhite,
  },
  loading: {
    textAlign: "center",
    marginTop: 40,
    color: colors.mutedGray,
  },
  scrollContent: {
    paddingBottom: 100,
  },
  form: {
    paddingHorizontal: 16,
    paddingTop: 16,
    gap: 16,
  },
  imagePreview: {
    height: 160,
    borderRadius: 12,
    overflow: "hidden",
    backgroundColor: colors.paleOrange,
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
    fontSize: 13,
    fontWeight: "600",
    color: colors.darkNavy,
  },
  input: {
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.dividerGray,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 15,
    color: colors.darkNavy,
  },
  inputMultiline: {
    minHeight: 80,
    textAlignVertical: "top",
  },
  row: {
    flexDirection: "row",
    gap: 12,
  },
  halfInput: {
    flex: 1,
  },
  categoryInput: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.dividerGray,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  categoryInputText: {
    fontSize: 15,
    color: colors.darkNavy,
  },
  categoryInputPlaceholder: {
    fontSize: 15,
    color: colors.mutedGray,
  },
  stepsSection: {
    gap: 12,
  },
  stepsHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: colors.darkNavy,
  },
  addStepButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 8,
    backgroundColor: colors.paleOrange,
  },
  addStepButtonText: {
    fontSize: 13,
    fontWeight: "600",
    color: colors.vividOrange,
  },
  stepsList: {
    gap: 8,
  },
  stepItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.dividerGray,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  stepInput: {
    flex: 1,
    fontSize: 14,
    color: colors.darkNavy,
  },
  removeStep: {
    padding: 4,
  },
  ingredientItem: {
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.dividerGray,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  ingredientRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  ingredientInput: {
    flex: 1,
    fontSize: 14,
    color: colors.darkNavy,
  },
  quantityInput: {
    width: 64,
    fontSize: 14,
    color: colors.darkNavy,
    textAlign: "center",
    backgroundColor: colors.offWhite,
    borderWidth: 1,
    borderColor: colors.dividerGray,
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 6,
  },
  suggestions: {
    marginTop: 8,
    gap: 6,
  },
  suggestionRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderWidth: 1,
    borderColor: colors.dividerGray,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
    backgroundColor: colors.offWhite,
  },
  createRow: {
    borderColor: colors.vividOrange,
    backgroundColor: colors.paleOrange,
  },
  suggestionName: {
    fontSize: 14,
    fontWeight: "600",
    color: colors.darkNavy,
    flex: 1,
  },
  suggestionMeta: {
    fontSize: 12,
    color: colors.mutedGray,
  },
  emptyIngredients: {
    fontSize: 14,
    color: colors.mutedGray,
    fontStyle: "italic",
    textAlign: "center",
    paddingVertical: 8,
  },
  submitButtons: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    paddingHorizontal: 16,
    paddingVertical: 16,
    flexDirection: "row",
    justifyContent: "flex-end",
    gap: 12,
    backgroundColor: colors.offWhite,
    borderTopWidth: 1,
    borderTopColor: colors.dividerGray,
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
  modalOverlay: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: colors.blackSoft,
    justifyContent: "center",
    paddingHorizontal: 16,
    zIndex: 10,
  },
  modal: {
    backgroundColor: colors.white,
    borderRadius: 16,
    padding: 20,
    gap: 12,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: colors.darkNavy,
    marginBottom: 8,
  },
  modalButtons: {
    flexDirection: "row",
    justifyContent: "flex-end",
    gap: 12,
    marginTop: 8,
  },
});
