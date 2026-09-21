import { useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

import AddIngredientCard from "../components/AddIngredientCard";
import IngredientCard, {
  type IngredientCardData,
} from "../components/IngredientCard";
import { type TranslationDictionary } from "../i18n";
import { colors } from "../theme/colors";

const API_URL = "http://localhost:4000/ingredients";

type IngredientFormState = {
  name: string;
  unit: string;
  category: string;
  price: string;
  supermarket: string;
};

const emptyForm: IngredientFormState = {
  name: "",
  unit: "",
  category: "",
  price: "",
  supermarket: "",
};

export default function IngredientsScreen({ t }: { t: TranslationDictionary }) {
  const [ingredients, setIngredients] = useState<IngredientCardData[]>([]);
  const [loading, setLoading] = useState(true);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [form, setForm] = useState<IngredientFormState>(emptyForm);

  const fetchIngredients = async () => {
    try {
      setLoading(true);
      const response = await fetch(API_URL);
      if (!response.ok) {
        throw new Error("Failed to fetch ingredients");
      }
      const data = (await response.json()) as IngredientCardData[];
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

  const handleCreateIngredient = async () => {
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

      const response = await fetch(API_URL, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        const error = await response.text();
        throw new Error(error || "Failed to create ingredient");
      }

      setForm(emptyForm);
      setSheetOpen(false);
      await fetchIngredients();
    } catch (error) {
      console.error(error);
    } finally {
      setSubmitting(false);
    }
  };

  const lists = useMemo(() => {
    return [...ingredients, { id: "add-ingredient" } as IngredientCardData];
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
                  onPress={() => setSheetOpen(true)}
                />
              );
            }

            return (
              <IngredientCard
                key={ingredient.id}
                ingredient={ingredient}
                onPress={() => undefined}
              />
            );
          })}
        </ScrollView>
      )}

      <Modal
        animationType="slide"
        transparent
        visible={sheetOpen}
        onRequestClose={() => setSheetOpen(false)}
      >
        <Pressable
          style={styles.modalBackdrop}
          onPress={() => setSheetOpen(false)}
        >
          <Pressable style={styles.sheet} onPress={() => undefined}>
            <View style={styles.sheetHandle} />
            <Text style={styles.sheetTitle}>{t.common.addIngredient}</Text>

            <ScrollView
              contentContainerStyle={styles.form}
              showsVerticalScrollIndicator={false}
            >
              <View style={styles.field}>
                <Text style={styles.label}>{t.common.name}</Text>
                <TextInput
                  value={form.name}
                  onChangeText={(value) =>
                    setForm((current) => ({ ...current, name: value }))
                  }
                  placeholder={t.common.examples.tomato}
                  style={styles.input}
                />
              </View>

              <View style={styles.field}>
                <Text style={styles.label}>{t.common.category}</Text>
                <TextInput
                  value={form.category}
                  onChangeText={(value) =>
                    setForm((current) => ({ ...current, category: value }))
                  }
                  placeholder={t.common.examples.produce}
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
                  keyboardType="decimal-pad"
                  style={styles.input}
                />
              </View>

              <View style={styles.field}>
                <Text style={styles.label}>{t.common.supermarket}</Text>
                <TextInput
                  value={form.supermarket}
                  onChangeText={(value) =>
                    setForm((current) => ({ ...current, supermarket: value }))
                  }
                  placeholder={t.common.examples.supermarket}
                  style={styles.input}
                />
              </View>
            </ScrollView>

            <Pressable
              style={[
                styles.submitButton,
                submitting && styles.submitButtonDisabled,
              ]}
              onPress={handleCreateIngredient}
              disabled={submitting}
            >
              <Text style={styles.submitButtonText}>
                {submitting ? t.common.saving : t.common.submit}
              </Text>
            </Pressable>
          </Pressable>
        </Pressable>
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
    justifyContent: "space-between",
    paddingBottom: 16,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: "rgba(17, 24, 39, 0.35)",
    justifyContent: "flex-end",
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
  input: {
    backgroundColor: "#ffffff",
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
    color: "#ffffff",
    fontSize: 16,
    fontWeight: "700",
  },
});
