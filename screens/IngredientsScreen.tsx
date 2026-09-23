import { useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Animated,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

import {
  createIngredient,
  getIngredients,
  updateIngredient,
  type Ingredient,
} from "../apis/ingredients";
import AddIngredientCard from "../components/AddIngredientCard";
import IngredientCard from "../components/IngredientCard";
import { type TranslationDictionary } from "../i18n";
import { colors } from "../theme/colors";

type IngredientFormState = {
  name: string;
  unit: string;
  category: string;
  price: string;
  supermarket: string;
};

type IngredientSheetMode = "create" | "edit" | "details";

const emptyForm: IngredientFormState = {
  name: "",
  unit: "",
  category: "",
  price: "",
  supermarket: "",
};

const toFormState = (ingredient?: Partial<Ingredient> | null) => ({
  name: ingredient?.name ?? "",
  unit: ingredient?.unit ?? "",
  category: ingredient?.category ?? "",
  price: ingredient?.price == null ? "" : String(ingredient.price),
  supermarket: ingredient?.supermarket ?? "",
});

export default function IngredientsScreen({ t }: { t: TranslationDictionary }) {
  const [ingredients, setIngredients] = useState<Ingredient[]>([]);
  const [loading, setLoading] = useState(true);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [sheetMode, setSheetMode] = useState<IngredientSheetMode>("create");
  const [selectedIngredientId, setSelectedIngredientId] = useState<
    string | null
  >(null);
  const [submitting, setSubmitting] = useState(false);
  const [form, setForm] = useState<IngredientFormState>(emptyForm);
  const sheetTranslateY = useRef(new Animated.Value(360)).current;

  const resetSheet = () => {
    setSheetOpen(false);
    setSheetMode("create");
    setSelectedIngredientId(null);
    setForm(emptyForm);
  };

  const fetchIngredients = async () => {
    try {
      setLoading(true);
      const data = await getIngredients();
      setIngredients(data);
    } catch (error) {
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchIngredients();
  }, []);

  useEffect(() => {
    if (!sheetOpen) {
      Animated.spring(sheetTranslateY, {
        toValue: 360,
        useNativeDriver: true,
        tension: 80,
        friction: 12,
      }).start();
      return;
    }

    sheetTranslateY.setValue(360);
    Animated.spring(sheetTranslateY, {
      toValue: 0,
      useNativeDriver: true,
      tension: 80,
      friction: 12,
    }).start();
  }, [sheetOpen, sheetTranslateY]);

  const handleOpenCreateSheet = () => {
    setForm(emptyForm);
    setSelectedIngredientId(null);
    setSheetMode("create");
    setSheetOpen(true);
  };

  const handleOpenIngredientDetails = (ingredient: Ingredient) => {
    setSelectedIngredientId(ingredient.id);
    setForm(toFormState(ingredient));
    setSheetMode("details");
    setSheetOpen(true);
  };

  const handleOpenIngredientEdit = (ingredient: Ingredient) => {
    setSelectedIngredientId(ingredient.id);
    setForm(toFormState(ingredient));
    setSheetMode("edit");
    setSheetOpen(true);
  };

  const handleSubmitIngredient = async () => {
    if (!form.name.trim()) {
      return;
    }

    setSubmitting(true);

    try {
      const payload = {
        name: form.name.trim(),
        unit: form.unit.trim() || undefined,
        category: form.category.trim() || undefined,
        price: form.price === "" ? undefined : Number(form.price),
        supermarket: form.supermarket.trim() || undefined,
      };

      if (sheetMode === "edit" && selectedIngredientId) {
        await updateIngredient(selectedIngredientId, payload);
      } else {
        await createIngredient(payload);
      }

      resetSheet();
      await fetchIngredients();
    } catch (error) {
      console.error(error);
    } finally {
      setSubmitting(false);
    }
  };

  const sheetTitle =
    sheetMode === "details"
      ? t.common.ingredientDetails
      : sheetMode === "edit"
        ? t.common.editIngredient
        : t.common.addIngredient;

  const isReadOnly = sheetMode === "details";

  const lists = useMemo(() => {
    return [{ id: "add-ingredient" } as Ingredient, ...ingredients];
  }, [ingredients]);

  return (
    <View style={styles.container}>
      <Text style={styles.title}>{t.screenTitles.ingredients}</Text>

      {loading ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={colors.vividOrange} />
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={styles.list}
          showsVerticalScrollIndicator={false}
        >
          {lists.map((ingredient) => {
            if (ingredient.id === "add-ingredient") {
              return (
                <AddIngredientCard
                  key="add-ingredient"
                  onPress={handleOpenCreateSheet}
                />
              );
            }

            return (
              <IngredientCard
                key={ingredient.id}
                ingredient={ingredient}
                t={t}
                onPress={() => handleOpenIngredientDetails(ingredient)}
                onEditPress={() => handleOpenIngredientEdit(ingredient)}
              />
            );
          })}
        </ScrollView>
      )}

      <Modal
        animationType="none"
        transparent
        visible={sheetOpen}
        onRequestClose={resetSheet}
      >
        <View style={styles.modalContainer}>
          <Pressable style={styles.modalBackdrop} onPress={resetSheet} />

          <Animated.View
            style={[
              styles.sheet,
              { transform: [{ translateY: sheetTranslateY }] },
            ]}
          >
            <Pressable onPress={() => undefined}>
              <View style={styles.sheetHandle} />
              <Text style={styles.sheetTitle}>{sheetTitle}</Text>

              <ScrollView
                contentContainerStyle={styles.form}
                showsVerticalScrollIndicator={false}
              >
                {isReadOnly ? (
                  <>
                    <View style={styles.field}>
                      <Text style={styles.label}>{t.common.name}</Text>
                      <Text style={styles.readOnlyValueText}>
                        {form.name || "—"}
                      </Text>
                    </View>

                    <View style={styles.field}>
                      <Text style={styles.label}>{t.common.category}</Text>
                      <Text style={styles.readOnlyValueText}>
                        {form.category || "—"}
                      </Text>
                    </View>

                    <View style={styles.field}>
                      <Text style={styles.label}>{t.common.unit}</Text>
                      <Text style={styles.readOnlyValueText}>
                        {form.unit || "—"}
                      </Text>
                    </View>

                    <View style={styles.field}>
                      <Text style={styles.label}>{t.common.price}</Text>
                      <Text style={styles.readOnlyValueText}>
                        {form.price ? `€${form.price}` : "—"}
                      </Text>
                    </View>

                    <View style={styles.field}>
                      <Text style={styles.label}>{t.common.supermarket}</Text>
                      <Text style={styles.readOnlyValueText}>
                        {form.supermarket || "—"}
                      </Text>
                    </View>
                  </>
                ) : (
                  <>
                    <View style={styles.field}>
                      <Text style={styles.label}>{t.common.name}</Text>
                      <TextInput
                        value={form.name}
                        onChangeText={(value) =>
                          setForm((current) => ({ ...current, name: value }))
                        }
                        placeholder={t.common.examples.tomato}
                        placeholderTextColor={colors.darkNavyPlaceholder}
                        style={styles.input}
                      />
                    </View>

                    <View style={styles.field}>
                      <Text style={styles.label}>{t.common.category}</Text>
                      <TextInput
                        value={form.category}
                        onChangeText={(value) =>
                          setForm((current) => ({
                            ...current,
                            category: value,
                          }))
                        }
                        placeholder={t.common.examples.produce}
                        placeholderTextColor={colors.darkNavyPlaceholder}
                        style={styles.input}
                      />
                    </View>

                    <View style={styles.field}>
                      <Text style={styles.label}>{t.common.unit}</Text>
                      <TextInput
                        value={form.unit}
                        onChangeText={(value) =>
                          setForm((current) => ({ ...current, unit: value }))
                        }
                        placeholder={t.common.examples.unit}
                        placeholderTextColor={colors.darkNavyPlaceholder}
                        style={styles.input}
                      />
                    </View>

                    <View style={styles.field}>
                      <Text style={styles.label}>{t.common.price}</Text>
                      <TextInput
                        value={form.price}
                        onChangeText={(value) =>
                          setForm((current) => ({ ...current, price: value }))
                        }
                        placeholder={t.common.examples.price}
                        placeholderTextColor={colors.darkNavyPlaceholder}
                        keyboardType="decimal-pad"
                        style={styles.input}
                      />
                    </View>

                    <View style={styles.field}>
                      <Text style={styles.label}>{t.common.supermarket}</Text>
                      <TextInput
                        value={form.supermarket}
                        onChangeText={(value) =>
                          setForm((current) => ({
                            ...current,
                            supermarket: value,
                          }))
                        }
                        placeholder={t.common.examples.supermarket}
                        placeholderTextColor={colors.darkNavyPlaceholder}
                        style={styles.input}
                      />
                    </View>
                  </>
                )}
              </ScrollView>

              {isReadOnly ? (
                <Pressable style={styles.submitButton} onPress={resetSheet}>
                  <Text style={styles.submitButtonText}>{t.common.close}</Text>
                </Pressable>
              ) : (
                <Pressable
                  style={[
                    styles.submitButton,
                    submitting && styles.submitButtonDisabled,
                  ]}
                  onPress={handleSubmitIngredient}
                  disabled={submitting}
                >
                  <Text style={styles.submitButtonText}>
                    {submitting
                      ? t.common.saving
                      : sheetMode === "edit"
                        ? t.common.saveChanges
                        : t.common.submit}
                  </Text>
                </Pressable>
              )}
            </Pressable>
          </Animated.View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.offWhite,
    paddingHorizontal: 16,
    paddingTop: 20,
    paddingBottom: 12,
  },
  title: {
    fontSize: 28,
    fontWeight: "700",
    color: colors.darkNavy,
    marginBottom: 18,
  },
  loadingContainer: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  list: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "flex-start",
    alignItems: "flex-start",
    paddingBottom: 16,
  },
  modalContainer: {
    flex: 1,
    justifyContent: "flex-end",
  },
  modalBackdrop: {
    position: "absolute",
    top: 0,
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: colors.blackSoft,
  },
  sheet: {
    backgroundColor: colors.offWhite,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 28,
    maxHeight: "85%",
  },
  sheetHandle: {
    width: 48,
    height: 5,
    borderRadius: 99,
    backgroundColor: colors.dividerGray,
    alignSelf: "center",
    marginBottom: 12,
  },
  sheetTitle: {
    fontSize: 24,
    fontWeight: "700",
    color: colors.darkNavy,
    marginBottom: 16,
  },
  form: {
    paddingBottom: 12,
  },
  field: {
    marginBottom: 14,
  },
  label: {
    fontSize: 14,
    fontWeight: "600",
    color: colors.darkNavy,
    marginBottom: 8,
  },
  readOnlyValueText: {
    fontSize: 16,
    lineHeight: 22,
    color: colors.darkNavy,
    paddingVertical: 4,
  },
  valueText: {
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.dividerGray,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 12,
    fontSize: 15,
    color: colors.darkNavy,
  },
  input: {
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.dividerGray,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 12,
    fontSize: 15,
    color: colors.darkNavy,
  },
  submitButton: {
    backgroundColor: colors.vividOrange,
    borderRadius: 14,
    paddingVertical: 14,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 8,
  },
  submitButtonDisabled: {
    opacity: 0.7,
  },
  submitButtonText: {
    color: colors.white,
    fontSize: 16,
    fontWeight: "700",
  },
});
