import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import { useRef, useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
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
import { goBackOr } from "../lib/navigation";
import { normalizeName } from "../lib/normalizeName";
import { showApiError, showError } from "../lib/toast";
import { isKnownUnit } from "../lib/units";
import { makeStyles, useTheme } from "../theme/ThemeProvider";
import { radius, size, space, text } from "../theme/tokens";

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

// Same limit as the API's note field (backend noteSchema).
const NOTE_MAX_LENGTH = 80;

// "" → null (no amount); anything that isn't a positive number → NaN, which
// marks the row invalid instead of being sent as null.
const parseQuantity = (text: string): number | null => {
  const trimmed = text.trim();
  if (!trimmed) return null;
  const value = Number(trimmed.replace(",", "."));
  return Number.isFinite(value) && value > 0 ? value : Number.NaN;
};

type StepRow = {
  key: string;
  text: string;
};

type Props = {
  t: TranslationDictionary;
};

export default function RecipeImportScreen({ t }: Props) {
  const styles = useStyles();
  const { color } = useTheme();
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
  const nextRowKey = useRef(0);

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
    nextRowKey.current = parsed.ingredients.length;

    // Pre-link rows against the catalog with the same normalization the
    // rest of the app uses; unmatched rows stay open for the user to link.
    setRows(
      parsed.ingredients.map((ingredient, index) => {
        const match = ingredientCatalog.find(
          (entry) =>
            !entry.categoryRef?.isNonFood &&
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
          // Same cap as the API's note field, so a long parsed note can't
          // fail the whole save.
          note: (ingredient.note ?? "").slice(0, NOTE_MAX_LENGTH),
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

  // Parser junk ("For the sauce:") is removed rather than linked; a line the
  // parser missed is added by hand.
  const handleAddRow = () => {
    const key = `ing-${nextRowKey.current++}`;
    setRows((prev) => [
      ...prev,
      {
        key,
        rawName: "",
        name: "",
        ingredientId: null,
        quantity: "",
        unit: null,
        note: "",
      },
    ]);
  };

  const handleRemoveRow = (key: string) => {
    setRows((prev) => prev.filter((row) => row.key !== key));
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
      (row.unit != null && !row.quantity.trim()) ||
      Number.isNaN(parseQuantity(row.quantity)),
  ).length;
  const stepTexts = steps.map((step) => step.text.trim());
  const missingStep = stepTexts.every((text) => !text);

  const canConfirm =
    Boolean(title.trim()) && !missingStep && invalidRowCount === 0;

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
        ingredients: rows.map((row) => ({
          ingredientId: row.ingredientId as string,
          quantity: parseQuantity(row.quantity),
          unit: row.unit,
          note: row.note.trim() || null,
        })),
      });
      goBackOr(router, "/recipes");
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
              accessibilityRole="button"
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
              accessibilityRole="button"
              onPress={() => goBackOr(router, "/recipes")}
              style={[styles.inputButton, styles.cancelButton]}
            >
              <Text style={styles.cancelButtonText}>{t.common.close}</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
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
              {t.recipes.importWarnings[warning] ?? warning}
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
              <Text style={styles.label}>{t.recipes.prepTime}</Text>
              <TextInput
                style={styles.input}
                value={prepTimeMin}
                onChangeText={setPrepTimeMin}
                keyboardType="numeric"
              />
            </View>
            <View style={styles.halfInput}>
              <Text style={styles.label}>{t.recipes.cookTime}</Text>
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
              <Pressable
                accessibilityRole="button"
                onPress={handleAddRow}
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
            {invalidRowCount > 0 && (
              <Text style={styles.blockHint}>
                {t.recipes.importLinkHint
                  .replace("{count}", String(invalidRowCount))
                  .replace("{total}", String(rows.length))}
              </Text>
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
                      <View style={styles.rawNameRow}>
                        <Text style={styles.rawNameText}>{row.rawName}</Text>
                        <Pressable
                          accessibilityRole="button"
                          accessibilityLabel={`${t.common.remove}: ${row.rawName || row.name}`}
                          onPress={() => handleRemoveRow(row.key)}
                          hitSlop={space.sm}
                          style={styles.removeStep}
                        >
                          <MaterialCommunityIcons
                            name="close"
                            size={20}
                            color={color.ink}
                          />
                        </Pressable>
                      </View>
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
                          maxLength={NOTE_MAX_LENGTH}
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
                      accessibilityRole="button"
                      accessibilityLabel={t.common.remove}
                      onPress={() => handleRemoveStep(step.key)}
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

        {/* Confirm */}
        <View style={styles.confirmButtons}>
          <Pressable
            accessibilityRole="button"
            onPress={() => setStage("input")}
            style={styles.cancelButton}
          >
            <Text style={styles.cancelButtonText}>{t.common.close}</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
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
        submitting={submittingIngredient || createIngredientMutation.isPending}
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
  scrollContent: {
    paddingBottom: space.xxl,
  },
  form: {
    paddingHorizontal: space.lg,
    paddingTop: space.lg,
    gap: space.lg,
  },
  title: {
    ...text.title,
    color: color.ink,
  },
  hint: {
    ...text.caption,
    color: color.inkMuted,
  },
  warningLine: {
    ...text.caption,
    color: color.ink,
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
    minHeight: 120,
    textAlignVertical: "top",
  },
  row: {
    flexDirection: "row",
    gap: space.md,
  },
  halfInput: {
    flex: 1,
  },
  sourceBox: {
    backgroundColor: color.ground,
    borderWidth: size.hairline,
    borderColor: color.line,
    borderRadius: radius.md,
    padding: space.sm,
    gap: space.xs,
  },
  sourceBoxLabel: {
    ...text.label,
    color: color.inkMuted,
  },
  sourceBoxText: {
    ...text.caption,
    color: color.ink,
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
  blockHint: {
    ...text.caption,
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
  rawNameRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: space.sm,
  },
  ingredientItem: {
    backgroundColor: color.ground,
    borderWidth: size.hairline,
    borderColor: color.line,
    borderRadius: radius.md,
    paddingHorizontal: space.sm,
    paddingVertical: space.sm,
    gap: space.sm,
  },
  rawNameText: {
    ...text.label,
    color: color.inkMuted,
    flex: 1,
  },
  ingredientRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.sm,
  },
  quantityInput: {
    ...text.body,
    width: 90,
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
    // UnitPicker renders full-width; no extra styling needed.
  },
  emptyText: {
    ...text.caption,
    color: color.inkMuted,
    fontStyle: "italic",
    textAlign: "center",
    paddingVertical: space.sm,
  },
  inputButtons: {
    paddingHorizontal: space.lg,
    paddingVertical: space.lg,
    flexDirection: "row",
    justifyContent: "flex-end",
    gap: space.md,
  },
  inputButton: {
    paddingVertical: space.sm,
    borderRadius: radius.md,
  },
  secondaryAction: {
    borderWidth: size.border,
    borderColor: color.controlBorder,
    borderRadius: radius.md,
    paddingVertical: space.sm,
    alignItems: "center",
    backgroundColor: color.ground,
  },
  secondaryActionDisabled: {
    opacity: 0.5,
  },
  secondaryActionText: {
    ...text.button,
    color: color.ink,
  },
  confirmButtons: {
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
    borderWidth: size.border,
    borderColor: color.controlBorder,
  },
  cancelButtonText: {
    ...text.button,
    color: color.ink,
  },
  submitButton: {
    paddingHorizontal: space.lg,
    backgroundColor: color.accent,
  },
  submitButtonText: {
    ...text.button,
    color: color.onAccent,
  },
}));
