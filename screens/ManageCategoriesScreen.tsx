import { useCallback, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { useFocusEffect } from "expo-router";

import {
  createCategory,
  deleteCategory,
  getCategories,
  updateCategory,
} from "../apis/categories";
import type { Category } from "../apis/types";
import ManageNamedList from "../components/ManageNamedList";
import { type TranslationDictionary } from "../i18n";
import { colors } from "../theme/colors";

type ManageCategoriesScreenProps = {
  t: TranslationDictionary;
  /** Which category set to manage — `INGREDIENT` today, `RECIPE` later. */
  type?: "INGREDIENT" | "RECIPE";
};

export default function ManageCategoriesScreen({
  t,
  type = "INGREDIENT",
}: ManageCategoriesScreenProps) {
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const loadCategories = useCallback(async () => {
    try {
      setLoading(true);
      setCategories(await getCategories(type));
    } catch (error) {
      console.error(error);
    } finally {
      setLoading(false);
    }
  }, [type]);

  useFocusEffect(
    useCallback(() => {
      void loadCategories();
    }, [loadCategories]),
  );

  const handleCreate = async (name: string) => {
    setSubmitting(true);
    try {
      const created = await createCategory({ name, type });
      setCategories((current) =>
        [...current, created].sort((a, b) => a.name.localeCompare(b.name)),
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleRename = async (id: string, name: string) => {
    setSubmitting(true);
    try {
      const updated = await updateCategory(id, { name });
      setCategories((current) =>
        current
          .map((category) => (category.id === id ? updated : category))
          .sort((a, b) => a.name.localeCompare(b.name)),
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id: string) => {
    setSubmitting(true);
    try {
      await deleteCategory(id);
      setCategories((current) =>
        current.filter((category) => category.id !== id),
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <View style={styles.container}>
      <Text style={styles.title}>{t.manageCategories.title}</Text>

      <ManageNamedList
        items={categories}
        loading={loading}
        submitting={submitting}
        labels={{
          addPlaceholder: t.manageCategories.addPlaceholder,
          addButton: t.manageCategories.addButton,
          renamePlaceholder: t.manageCategories.renamePlaceholder,
          renameButton: t.manageCategories.renameButton,
          deleteButton: t.manageCategories.deleteButton,
          saveButton: t.manageCategories.saveButton,
          cancelButton: t.manageCategories.cancelButton,
          empty: t.manageCategories.empty,
        }}
        onCreate={handleCreate}
        onRename={handleRename}
        onDelete={handleDelete}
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
});
