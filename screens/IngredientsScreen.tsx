import { useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Animated,
  ScrollView,
  StyleSheet,
  Text,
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
import IngredientModal, {
  type IngredientFormState,
} from "../components/IngredientModal";
import { type TranslationDictionary } from "../i18n";
import {
  emptyIngredientForm,
  getDraftPriceError,
  normalizeIngredientPayload,
} from "../lib/ingredientForm";
import { colors } from "../theme/colors";

type IngredientSheetMode = "create" | "edit" | "details";

const emptyForm: IngredientFormState = emptyIngredientForm;

const toFormState = (ingredient?: Partial<Ingredient> | null) => ({
  name: ingredient?.name ?? "",
  unit: ingredient?.unit ?? "",
  category: ingredient?.category ?? "",
  categoryId: ingredient?.categoryId ?? "",
  price: "",
  supermarket: "",
  prices:
    ingredient?.prices?.map((entry) => ({
      supermarket: entry.supermarket,
      price: String(entry.price),
    })) ?? [],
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

    if (getDraftPriceError(form)) {
      return;
    }

    setSubmitting(true);

    try {
      const payload = normalizeIngredientPayload(
        form,
        sheetMode === "edit" ? "edit" : "create",
      );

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

      <IngredientModal
        visible={sheetOpen}
        mode={sheetMode}
        form={form}
        onChangeField={(field, value) =>
          setForm((current) => ({ ...current, [field]: value }))
        }
        onClose={resetSheet}
        onSubmit={handleSubmitIngredient}
        submitting={submitting}
        t={t}
        sheetTranslateY={sheetTranslateY}
      />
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
});
