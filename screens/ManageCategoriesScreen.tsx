import { StyleSheet, Text, View } from "react-native";
import BackButton from "../components/BackButton";
import ManageNamedList from "../components/ManageNamedList";
import {
  useCategoriesQuery,
  useCreateCategory,
  useDeleteCategory,
  useUpdateCategory,
} from "../hooks/queries/useCategories";
import type { TranslationDictionary } from "../i18n";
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
  const { data: categories = [], isLoading: loading } =
    useCategoriesQuery(type);
  const createCategoryMutation = useCreateCategory();
  const updateCategoryMutation = useUpdateCategory();
  const deleteCategoryMutation = useDeleteCategory();
  const submitting =
    createCategoryMutation.isPending ||
    updateCategoryMutation.isPending ||
    deleteCategoryMutation.isPending;

  const handleCreate = async (name: string) => {
    await createCategoryMutation.mutateAsync({ name, type });
  };

  const handleRename = async (id: string, name: string) => {
    await updateCategoryMutation.mutateAsync({ id, payload: { name } });
  };

  const handleDelete = async (id: string) => {
    await deleteCategoryMutation.mutateAsync(id);
  };

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <BackButton fallbackHref="/settings" label={t.common.back} />
        <Text style={styles.title}>{t.manageCategories.title}</Text>
      </View>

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
          duplicate: t.manageCategories.duplicate,
          requestFailed: t.common.errors.requestFailed,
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
    flex: 1,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginBottom: 18,
  },
});
