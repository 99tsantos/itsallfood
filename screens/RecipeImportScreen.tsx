import { MaterialIcons } from "@expo/vector-icons";
import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import { useRef, useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { ApiError } from "../apis/client";
import type { Ingredient } from "../apis/ingredients";
import type { RecipeDraft } from "../apis/recipes";
import BackButton from "../components/BackButton";
import IngredientModal from "../components/IngredientModal";
import IngredientTypeahead from "../components/IngredientTypeahead";
import UnitPicker from "../components/UnitPicker";
import {
  ingredientKeys,
  useCreateIngredient,
  useIngredientsQuery,
} from "../hooks/queries/useIngredients";
import {
  useCreateRecipe,
  useImportRecipeFromUrl,
  useParseRecipeDraft,
} from "../hooks/queries/useRecipes";
import { useIngredientCreateSheet } from "../hooks/useIngredientCreateSheet";
import type { TranslationDictionary } from "../i18n";
import { normalizeIngredientPayload } from "../lib/ingredientForm";
import { normalizeName } from "../lib/normalizeName";
import { showApiError, showError } from "../lib/toast";
import { isKnownUnit } from "../lib/units";
import { color, fontFamily, size, text } from "../theme/tokens";

// Recipe import (Phase 3): paste text or fetch a page URL on the backend, then
// review a mandatory draft. Ingredient rows arrive as raw names — linking them
// to catalog ingredients (or creating inline) is part of this screen; the
// confirm writes through the normal createRecipe flow.

type ImportIngredientRow = {
  key: string;
  rawName: string;
  name: string;
  ingredientId: string | null;
  quantity: string;
  unit: string | null;
  note: string;
};

type StepRow = {
  key: string;
  text: string;
};

type Props = {
  t: TranslationDictionary;
};

export default function RecipeImportScreen({ t }: Props) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { data: ingredientCatalog = [] } = useIngredientsQuery();
  const createRecipeMutation = useCreateRecipe();
  const createIngredientMutation = useCreateIngredient();
  const parseDraftMutation = useParseRecipeDraft();
  const fetchDraftMutation = useImportRecipeFromUrl();

  const [stage, setStage] = useState<"input" | "review">("input");
  const [pasteText, setPasteText] = useState("");
  const [sourceUrlText, setSourceUrlText] = useState("");
  const [draft, setDraft] = useState<RecipeDraft | null>(null);

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [prepTimeMin, setPrepTimeMin] = useState("");
  const [cookTimeMin, setCookTimeMin] = useState("");
  const [servings, setServings] = useState("");
  const [steps, setSteps] = useState<StepRow[]>([{ key: "step-0", text: "" }]);
  const [rows, setRows] = useState<ImportIngredientRow[]>([]);
  const nextStepKey = useRef(1);

  const {
    createForm,
    setCreateForm,
    createSheetOpen,
    submittingIngredient,
    resetCreateSheet,
    openCreateSheet,
  } = useIngredientCreateSheet();
  const [pendingIngredientRowKey, setPendingIngredientRowKey] = useState<
    string | null
  >(null);

  const importing =
    parseDraftMutation.isPending || fetchDraftMutation.isPending;

  const startReview = (parsed: RecipeDraft) => {
    setDraft(parsed);
    setTitle(parsed.title ?? "");
    setDescription(parsed.description ?? "");
    setImageUrl(parsed.imageUrl ?? "");
    setPrepTimeMin(
      parsed.prepTimeMin != null ? String(parsed.prepTimeMin) : "",
    );
    setCookTimeMin(
      parsed.cookTimeMin != null ? String(parsed.cookTimeMin) : "",
    );
    setServings(parsed.servings != null ? String(parsed.servings) : "");

    const parsedSteps: StepRow[] = parsed.steps.map((text, index) => ({
      key: `step-${index}`,
      text,
    }));
    setSteps(
      parsedSteps.length > 0 ? parsedSteps : [{ key: "step-0", text: "" }],
    );
    nextStepKey.current = Math.max(parsedSteps.length, 1);

    // Pre-link rows against the catalog with the same normalization the
    // rest of the app uses; unmatched rows stay open for the user to link.
    setRows(
      parsed.ingredients.map((ingredient, index) => {
        const match = ingredientCatalog.find(
          (entry) =>
            normalizeName(entry.name) === normalizeName(ingredient.rawName),
        );
        return {
          key: `ing-${index}`,
          rawName: ingredient.rawName,
          name: match?.name ?? ingredient.rawName,
          ingredientId: match?.id ?? null,
          quantity:
            ingredient.quantity != null ? String(ingredient.quantity) : "",
          unit: ingredient.unit,
          note: ingredient.note ?? "",
        };
      }),
    );
    setStage("review");
  };

  const handleParse = async () => {
    if (!pasteText.trim() || importing) return;
    try {
      const parsed = await parseDraftMutation.mutateAsync(pasteText);
      startReview(parsed);
    } catch (error) {
      handleImportError(error);
    }
  };

  const handleFetchUrl = async () => {
    if (!sourceUrlText.trim() || importing) return;
    try {
      const parsed = await fetchDraftMutation.mutateAsync(sourceUrlText.trim());
      startReview(parsed);
    } catch (error) {
      handleImportError(error);
    }
  };

  const handleImportError = (error: unknown) => {
    if (error instanceof ApiError && error.status === 429) {
      showError(t.recipes.importRateLimited);
      return;
    }
    showApiError(error, t.recipes.importFailed);
  };

  const handleStepTextChange = (key: string, text: string) => {
    setSteps((prev) =>
      prev.map((step) => (step.key === key ? { ...step, text } : step)),
    );
  };

  const handleAddStep = () => {
    const key = `step-${nextStepKey.current++}`;
    setSteps((prev) => [...prev, { key, text: "" }]);
  };

  const handleRemoveStep = (key: string) => {
    setSteps((prev) =>
      prev.length <= 1 ? prev : prev.filter((step) => step.key !== key),
    );
  };

  const handleIngredientSelect = (key: string, ingredient: Ingredient) => {
    setRows((prev) =>
      prev.map((row) =>
        row.key === key
          ? { ...row, ingredientId: ingredient.id, name: ingredient.name }
          : row,
      ),
    );
  };

  const handleIngredientNameChange = (key: string, name: string) => {
    setRows((prev) =>
      prev.map((row) =>
        row.key === key ? { ...row, name, ingredientId: null } : row,
      ),
    );
  };

  const handleCreateIngredientForRow = (key: string, name: string) => {
    setPendingIngredientRowKey(key);
    openCreateSheet(name);
  };

  const handleSubmitCreateIngredient = async () => {
    if (!createForm.name.trim()) return;

    try {
      // Keep the backend as the safety net for duplicates: a P2002 falls back
      // to the existing catalog ingredient (same flow as the create form).
      const created = await createIngredientMutation.mutateAsync(
        normalizeIngredientPayload(createForm),
      );
      void queryClient.invalidateQueries({ queryKey: ingredientKeys.all });
      if (pendingIngredientRowKey) {
        handleIngredientSelect(pendingIngredientRowKey, created);
      }
      setPendingIngredientRowKey(null);
      resetCreateSheet();
    } catch (error) {
      const existing = ingredientCatalog.find(
        (ingredient) =>
          normalizeName(ingredient.name) === normalizeName(createForm.name),
      );
      if (existing) {
        if (pendingIngredientRowKey) {
          handleIngredientSelect(pendingIngredientRowKey, existing);
        }
        setPendingIngredientRowKey(null);
        resetCreateSheet();
        return;
      }
      showApiError(error, t.common.errors.requestFailed);
    }
  };

  const invalidRowCount = rows.filter(
    (row) =>
      !row.ingredientId ||
      // No unit is valid ("3 eggs", "salt to taste"); only an unknown one isn't.
      (row.unit != null && !isKnownUnit(row.unit)) ||
      (row.unit != null && !row.quantity.trim()),
  ).length;
  const stepTexts = steps.map((step) => step.text.trim());
  const missingStep = stepTexts.every((text) => !text);

  const canConfirm =
    Boolean(title.trim()) &&
    !missingStep &&
    invalidRowCount === 0 &&
    rows.length > 0;
  const linkedCount = rows.filter((row) => row.ingredientId).length;

  const handleConfirm = async () => {
    if (!canConfirm || importing) return;

    try {
      await createRecipeMutation.mutateAsync({
        title: title.trim(),
        description: description.trim() || undefined,
        imageUrl: imageUrl.trim() || undefined,
        sourceUrl: draft?.sourceUrl ?? undefined,
        prepTimeMin: prepTimeMin ? parseInt(prepTimeMin, 10) : undefined,
        cookTimeMin: cookTimeMin ? parseInt(cookTimeMin, 10) : undefined,
        servings: servings ? parseInt(servings, 10) : undefined,
        steps: stepTexts.filter(Boolean).map((text) => ({ text })),
        ingredients: rows.map((row) => {
          const trimmed = row.quantity.trim();
          return {
            ingredientId: row.ingredientId as string,
            quantity: trimmed ? Number(trimmed.replace(",", ".")) : null,
            unit: row.unit,
            note: row.note.trim() || null,
          };
        }),
      });
      router.replace("/recipes");
    } catch {
      // Reported by the global mutation toast (lib/queryClient.ts).
    }
  };

  // ---- render ---------------------------------------------------------------

  if (stage === "input") {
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
            <Text style={styles.title}>{t.recipes.importTitle}</Text>
            <Text style={styles.hint}>{t.recipes.importHint}</Text>

            <Text style={styles.label}>{t.recipes.importPasteLabel}</Text>
            <TextInput
              style={[styles.input, styles.inputMultiline]}
              value={pasteText}
              onChangeText={setPasteText}
              placeholder={t.recipes.importPastePlaceholder}
              placeholderTextColor={color.inkPlaceholder}
              multiline
              autoCapitalize="sentences"
            />

            <Text style={styles.label}>{t.recipes.importUrlLabel}</Text>
            <TextInput
              style={styles.input}
              value={sourceUrlText}
              onChangeText={setSourceUrlText}
              placeholder={t.recipes.importUrlPlaceholder}
              placeholderTextColor={color.inkPlaceholder}
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="url"
            />
            <Pressable
              onPress={() => void handleFetchUrl()}
              style={[
                styles.secondaryAction,
                (importing || !sourceUrlText.trim()) &&
                  styles.secondaryActionDisabled,
              ]}
              disabled={importing || !sourceUrlText.trim()}
            >
              <Text style={styles.secondaryActionText}>
                {importing ? t.recipes.importWorking : t.recipes.importFetch}
              </Text>
            </Pressable>
          </View>

          <View style={styles.inputButtons}>
            <Pressable
              onPress={() => {
                if (router.canGoBack()) {
                  router.back();
                } else {
                  router.replace("/recipes");
                }
              }}
              style={[styles.inputButton, styles.cancelButton]}
            >
              <Text style={styles.cancelButtonText}>{t.common.close}</Text>
            </Pressable>
            <Pressable
              onPress={() => void handleParse()}
              style={[styles.inputButton, styles.submitButton]}
              disabled={importing || !pasteText.trim()}
            >
              <Text style={styles.submitButtonText}>
                {importing ? t.recipes.importWorking : t.recipes.importParse}
              </Text>
            </Pressable>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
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
          <Text style={styles.title}>{t.recipes.importReview}</Text>
          <Text style={styles.hint}>{t.recipes.importHint}</Text>

          {(draft?.warnings ?? []).map((warning) => (
            <Text key={warning} style={styles.warningLine}>
              {warning}
            </Text>
          ))}

          <Text style={styles.label}>{t.common.name} *</Text>
          <TextInput
            style={styles.input}
            value={title}
            onChangeText={setTitle}
            autoCapitalize="words"
            autoCorrect={false}
          />

          <Text style={styles.label}>{t.recipes.description}</Text>
          <TextInput
            style={[styles.input, styles.inputMultiline]}
            value={description}
            onChangeText={setDescription}
            multiline
            autoCapitalize="sentences"
          />

          <Text style={styles.label}>{t.recipes.imageUrl}</Text>
          <TextInput
            style={styles.input}
            value={imageUrl}
            onChangeText={setImageUrl}
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="url"
          />

          <View style={styles.row}>
            <View style={styles.halfInput}>
              <Text style={styles.label}>{t.recipes.prepTime} (min)</Text>
              <TextInput
                style={styles.input}
                value={prepTimeMin}
                onChangeText={setPrepTimeMin}
                keyboardType="numeric"
              />
            </View>
            <View style={styles.halfInput}>
              <Text style={styles.label}>{t.recipes.cookTime} (min)</Text>
              <TextInput
                style={styles.input}
                value={cookTimeMin}
                onChangeText={setCookTimeMin}
                keyboardType="numeric"
              />
            </View>
          </View>

          <View style={styles.row}>
            <View style={styles.halfInput}>
              <Text style={styles.label}>{t.common.servings}</Text>
              <TextInput
                style={styles.input}
                value={servings}
                onChangeText={setServings}
                keyboardType="numeric"
              />
            </View>
          </View>

          {/* Original text stays visible for reference while linking rows. */}
          {pasteText.trim().length > 0 && (
            <View style={styles.sourceBox}>
              <Text style={styles.sourceBoxLabel}>
                {t.recipes.importPasteLabel}
              </Text>
              <Text style={styles.sourceBoxText} numberOfLines={6}>
                {pasteText.trim()}
              </Text>
            </View>
          )}

          {/* Ingredients */}
          <View style={styles.stepsSection}>
            <View style={styles.stepsHeader}>
              <Text style={styles.sectionTitle}>{t.recipes.ingredients}</Text>
              {rows.length > 0 && (
                <Text style={styles.linkHint}>
                  {t.recipes.importLinkHint
                    .replace("{count}", String(linkedCount))
                    .replace("{total}", String(rows.length))}
                </Text>
              )}
            </View>
            {invalidRowCount > 0 && (
              <Text style={styles.blockHint}>{t.recipes.importLinkHint}</Text>
            )}
            <View style={styles.stepsList}>
              {rows.length === 0 ? (
                <Text style={styles.emptyText}>{t.recipes.noIngredients}</Text>
              ) : (
                rows.map((row) => {
                  const selectedIds = rows
                    .map((item) => item.ingredientId)
                    .filter((id): id is string => id !== null);

                  return (
                    <View key={row.key} style={styles.ingredientItem}>
                      <Text style={styles.rawNameText}>{row.rawName}</Text>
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
                            setRows((prev) =>
                              prev.map((item) =>
                                item.key === row.key
                                  ? { ...item, quantity: text }
                                  : item,
                              ),
                            )
                          }
                          placeholder={t.recipes.quantity}
                          placeholderTextColor={color.inkPlaceholder}
                          keyboardType="decimal-pad"
                        />
                        <TextInput
                          style={styles.noteInput}
                          value={row.note}
                          onChangeText={(text) =>
                            setRows((prev) =>
                              prev.map((item) =>
                                item.key === row.key
                                  ? { ...item, note: text }
                                  : item,
                              ),
                            )
                          }
                          placeholder={t.units.notePlaceholder}
                          placeholderTextColor={color.inkPlaceholder}
                        />
                      </View>
                      <View style={styles.unitPickerWrap}>
                        <UnitPicker
                          value={
                            row.unit && isKnownUnit(row.unit) ? row.unit : null
                          }
                          onSelect={(unit) =>
                            setRows((prev) =>
                              prev.map((item) =>
                                item.key === row.key ? { ...item, unit } : item,
                              ),
                            )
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
              <Pressable onPress={handleAddStep} style={styles.addStepButton}>
                <MaterialIcons name="add" size={20} color={color.ink} />
                <Text style={styles.addStepButtonText}>
                  {t.recipes.addStep}
                </Text>
              </Pressable>
            </View>
            {missingStep && (
              <Text style={styles.blockHint}>{t.recipes.importStepsHint}</Text>
            )}
            <View style={styles.stepsList}>
              {steps.map((step) => (
                <View key={step.key} style={styles.stepItem}>
                  <TextInput
                    style={styles.stepInput}
                    value={step.text}
                    onChangeText={(text) =>
                      handleStepTextChange(step.key, text)
                    }
                    autoCapitalize="sentences"
                    multiline
                  />
                  {steps.length > 1 && (
                    <Pressable
                      onPress={() => handleRemoveStep(step.key)}
                      style={styles.removeStep}
                    >
                      <MaterialIcons name="close" size={20} color={color.ink} />
                    </Pressable>
                  )}
                </View>
              ))}
            </View>
          </View>
        </View>

        {/* Confirm */}
        <View style={styles.confirmButtons}>
          <Pressable
            onPress={() => setStage("input")}
            style={styles.cancelButton}
          >
            <Text style={styles.cancelButtonText}>{t.common.close}</Text>
          </Pressable>
          <Pressable
            onPress={() => void handleConfirm()}
            style={styles.submitButton}
            disabled={!canConfirm || createRecipeMutation.isPending}
          >
            <Text style={styles.submitButtonText}>
              {createRecipeMutation.isPending
                ? t.common.saving
                : t.recipes.createRecipe}
            </Text>
          </Pressable>
        </View>
      </ScrollView>

      {/* Create-ingredient sheet (shared with the recipe create form) */}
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
        onSubmit={() => void handleSubmitCreateIngredient()}
        submitting={submittingIngredient}
        t={t}
      />
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: color.ground,
  },
  scrollContent: {
    paddingBottom: 100,
  },
  form: {
    paddingHorizontal: 16,
    paddingTop: 16,
    gap: 16,
  },
  title: {
    ...text.title,
    color: color.ink,
  },
  hint: {
    fontSize: 13,
    color: color.inkMuted,
    lineHeight: 18,
    fontFamily: fontFamily.regular,
  },
  warningLine: {
    fontSize: 13,
    color: color.ink,
    fontFamily: fontFamily.regular,
  },
  label: {
    fontSize: 13,
    fontFamily: fontFamily.semibold,
    color: color.ink,
  },
  input: {
    backgroundColor: color.ground,
    borderWidth: size.border,
    borderColor: color.controlBorder,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 16,
    color: color.ink,
    fontFamily: fontFamily.regular,
  },
  inputMultiline: {
    minHeight: 120,
    textAlignVertical: "top",
  },
  row: {
    flexDirection: "row",
    gap: 12,
  },
  halfInput: {
    flex: 1,
  },
  sourceBox: {
    backgroundColor: color.ground,
    borderWidth: 1,
    borderColor: color.line,
    borderRadius: 10,
    padding: 10,
    gap: 4,
  },
  sourceBoxLabel: {
    fontSize: 13,
    fontFamily: fontFamily.semibold,
    color: color.inkMuted,
  },
  sourceBoxText: {
    fontSize: 13,
    color: color.ink,
    lineHeight: 17,
    fontFamily: fontFamily.regular,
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
    fontFamily: fontFamily.bold,
    color: color.ink,
  },
  linkHint: {
    fontSize: 13,
    color: color.inkMuted,
    fontFamily: fontFamily.regular,
  },
  blockHint: {
    fontSize: 13,
    color: color.ink,
    fontFamily: fontFamily.regular,
  },
  addStepButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 6,
    backgroundColor: color.tint,
  },
  addStepButtonText: {
    fontSize: 13,
    fontFamily: fontFamily.semibold,
    color: color.ink,
  },
  stepsList: {
    gap: 8,
  },
  stepItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: color.ground,
    borderWidth: 1,
    borderColor: color.line,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  stepInput: {
    flex: 1,
    fontSize: 16,
    color: color.ink,
    fontFamily: fontFamily.regular,
  },
  removeStep: {
    padding: 4,
  },
  ingredientItem: {
    backgroundColor: color.ground,
    borderWidth: 1,
    borderColor: color.line,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
    gap: 8,
  },
  rawNameText: {
    fontSize: 13,
    fontFamily: fontFamily.semibold,
    color: color.inkMuted,
  },
  ingredientRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  quantityInput: {
    width: 90,
    fontSize: 16,
    color: color.ink,
    textAlign: "center",
    backgroundColor: color.ground,
    borderWidth: size.border,
    borderColor: color.controlBorder,
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 6,
    fontFamily: fontFamily.regular,
  },
  noteInput: {
    flex: 1,
    fontSize: 16,
    color: color.ink,
    backgroundColor: color.ground,
    borderWidth: size.border,
    borderColor: color.controlBorder,
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 6,
    fontFamily: fontFamily.regular,
  },
  unitPickerWrap: {
    // UnitPicker renders full-width; no extra styling needed.
  },
  emptyText: {
    fontSize: 14,
    color: color.inkMuted,
    fontStyle: "italic",
    textAlign: "center",
    paddingVertical: 8,
    fontFamily: fontFamily.regular,
  },
  inputButtons: {
    paddingHorizontal: 16,
    paddingVertical: 16,
    flexDirection: "row",
    justifyContent: "flex-end",
    gap: 12,
  },
  inputButton: {
    paddingVertical: 10,
    borderRadius: 10,
  },
  secondaryAction: {
    borderWidth: size.border,
    borderColor: color.controlBorder,
    borderRadius: 10,
    paddingVertical: 10,
    alignItems: "center",
    backgroundColor: color.ground,
  },
  secondaryActionDisabled: {
    opacity: 0.5,
  },
  secondaryActionText: {
    fontSize: 15,
    fontFamily: fontFamily.semibold,
    color: color.ink,
  },
  confirmButtons: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    paddingHorizontal: 16,
    paddingVertical: 16,
    flexDirection: "row",
    justifyContent: "flex-end",
    gap: 12,
    backgroundColor: color.ground,
    borderTopWidth: 1,
    borderTopColor: color.line,
  },
  cancelButton: {
    paddingHorizontal: 20,
    borderWidth: size.border,
    borderColor: color.controlBorder,
  },
  cancelButtonText: {
    fontSize: 15,
    fontFamily: fontFamily.semibold,
    color: color.ink,
  },
  submitButton: {
    paddingHorizontal: 20,
    backgroundColor: color.accent,
  },
  submitButtonText: {
    fontSize: 15,
    fontFamily: fontFamily.semibold,
    color: color.onAccent,
  },
});
