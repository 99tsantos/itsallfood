import { MaterialIcons, MaterialCommunityIcons } from "@expo/vector-icons";
import { useCallback, useEffect, useRef, useState } from "react";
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
import {
  PanGestureHandler,
  GestureDetector,
  Gesture,
} from "react-native-gesture-handler";
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withSpring,
  withTiming,
  runOnJS,
  type SharedValue,
} from "react-native-reanimated";

import { createRecipe, updateRecipe, getRecipeById } from "../apis/recipes";
import { getCategories, createCategory } from "../apis/categories";
import type { Category } from "../apis/types";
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
  const [loading, setLoading] = useState(mode === "edit");
  const [saving, setSaving] = useState(false);
  const [imageError, setImageError] = useState(false);

  // Drag and drop state
  const dragIndices = useSharedValue<{ from: number; to: number } | null>(null);
  const itemHeights = useRef<Map<number, number>>(new Map());
  const animatedPositions = useRef<SharedValue<number>[]>([]);

  // Initialize animated positions
  useEffect(() => {
    animatedPositions.current = steps.map((_, i) => useSharedValue(i));
  }, [steps.length]);

  // Load categories and recipe data (for edit mode)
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

  const handleDragStart = (fromIndex: number) => {
    dragIndices.value = { from: fromIndex, to: fromIndex };
  };

  const handleDragEnd = (fromIndex: number, toIndex: number) => {
    if (fromIndex === toIndex) return;
    setSteps((prev) => {
      const next = [...prev];
      const [removed] = next.splice(fromIndex, 1);
      next.splice(toIndex, 0, removed);
      return next;
    });
    dragIndices.value = null;
  };

  const handleSubmit = async () => {
    if (!title.trim()) return;
    if (steps.some((s) => !s.text.trim())) return;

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
      const cat = await createCategory({ name: newCategoryName.trim(), type: "RECIPE" });
      setCategories((prev) => [...prev, cat]);
      setCategoryId(cat.id);
      setNewCategoryName("");
      setShowCategoryModal(false);
    } catch (error) {
      console.error(error);
    }
  };

  const renderStepItem = ({ item, index }: { item: StepInput; index: number }) => {
    const translateY = animatedPositions.current[index]?.value ?? 0;
    const animatedStyle = useAnimatedStyle(() => ({
      transform: [{ translateY: withSpring(translateY) }],
    }));

    return (
      <GestureDetector
        gesture={Gesture.Pan()
          .onBegin(() => {
            handleDragStart(index);
          })
          .onUpdate((event) => {
            const currentIndex = dragIndices.value?.from ?? index;
            const deltaY = event.translationY;
            const itemHeight = itemHeights.current.get(currentIndex) ?? 60;
            const moveThreshold = itemHeight / 2;

            let targetIndex = currentIndex;
            if (deltaY < -moveThreshold && currentIndex > 0) {
              targetIndex = currentIndex - 1;
            } else if (deltaY > moveThreshold && currentIndex < steps.length - 1) {
              targetIndex = currentIndex + 1;
            }

            if (targetIndex !== dragIndices.value?.to) {
              dragIndices.value = { from: currentIndex, to: targetIndex };
              runOnJS(() => {
                animatedPositions.current[targetIndex].value = withTiming(
                  (currentIndex - targetIndex) * itemHeight,
                  { duration: 150 },
                );
                animatedPositions.current[currentIndex].value = withTiming(
                  (targetIndex - currentIndex) * itemHeight,
                  { duration: 150 },
                );
              })();
            }
          })
          .onEnd(() => {
            const { from, to } = dragIndices.value ?? { from: index, to: index };
            if (from !== to) {
              handleDragEnd(from, to);
              // Reset animated positions
              animatedPositions.current.forEach((pos, i) => {
                pos.value = withTiming(0, { duration: 150 });
              });
            } else {
              animatedPositions.current[index].value = withTiming(0, { duration: 150 });
            }
            dragIndices.value = null;
          })
        }
      >
        <Animated.View
          style={[styles.stepItem, animatedStyle]}
          onLayout={(e) => {
            itemHeights.current.set(index, e.nativeEvent.layout.height);
          }}
        >
          <View style={styles.dragHandle}>
            <MaterialIcons name="drag-indicator" size={24} color={colors.mutedGray} />
          </View>
          <TextInput
            style={styles.stepInput}
            value={item.text}
            onChangeText={(text) => handleStepTextChange(index, text)}
            placeholder={`${index + 1}. ${t.recipes.stepPlaceholder}`}
            autoCapitalize="sentences"
            multiline
            numberOfLines={2}
          />
          {steps.length > 1 && (
            <Pressable onPress={() => handleRemoveStep(index)} style={styles.removeStep}>
              <MaterialIcons name="close" size={20} color={colors.vividOrange} />
            </Pressable>
          )}
        </Animated.View>
      </GestureDetector>
    );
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
                <Image source={{ uri: imageUrl }} style={styles.imagePreviewImg} resizeMode="cover" />
              ) : (
                <View style={styles.imagePlaceholder}>
                  <MaterialIcons name="image" size={32} color={colors.mutedGray} />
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
            keyboardType="numeric"
          />

          {/* Category */}
          <Text style={styles.label}>{t.recipes.category}</Text>
          <Pressable style={styles.categoryInput} onPress={() => setShowCategoryModal(true)}>
            <Text style={categoryId ? styles.categoryInputText : styles.categoryInputPlaceholder}>
              {categoryId
                ? categories.find((c) => c.id === categoryId)?.name ?? ""
                : t.common.uncategorized}
            </Text>
            <MaterialIcons name="chevron-right" size={20} color={colors.mutedGray} />
          </Pressable>

          {/* Steps */}
          <View style={styles.stepsSection}>
            <View style={styles.stepsHeader}>
              <Text style={styles.sectionTitle}>{t.recipes.steps}</Text>
              <Pressable onPress={handleAddStep} style={styles.addStepButton}>
                <MaterialIcons name="add" size={20} color={colors.vividOrange} />
                <Text style={styles.addStepButtonText}>{t.recipes.addStep}</Text>
              </Pressable>
            </View>
            <View style={styles.stepsList}>
              {steps.map((step, index) => renderStepItem({ item: step, index }))}
            </View>
          </View>
        </View>

        {/* Submit Buttons */}
        <View style={styles.submitButtons}>
          <Pressable onPress={() => router.back()} style={styles.cancelButton}>
            <Text style={styles.cancelButtonText}>{t.common.close}</Text>
          </Pressable>
          <Pressable onPress={handleSubmit} style={styles.submitButton} disabled={saving || !title.trim()}>
            <Text style={styles.submitButtonText}>
              {saving ? t.common.saving : mode === "create" ? t.recipes.createRecipe : t.recipes.saveRecipe}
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
              autoCapitalize="words"
              autoFocus
            />
            <View style={styles.modalButtons}>
              <Pressable onPress={() => setShowCategoryModal(false)} style={styles.cancelButton}>
                <Text style={styles.cancelButtonText}>{t.common.close}</Text>
              </Pressable>
              <Pressable onPress={handleCreateCategory} style={styles.submitButton} disabled={!newCategoryName.trim()}>
                <Text style={styles.submitButtonText}>{t.common.createIngredient}</Text>
              </Pressable>
            </View>
          </View>
        </View>
      )}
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
  dragHandle: {
    padding: 4,
  },
  stepInput: {
    flex: 1,
    fontSize: 14,
    color: colors.darkNavy,
  },
  removeStep: {
    padding: 4,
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