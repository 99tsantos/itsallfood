import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useState } from "react";
import { Pressable, Text, View } from "react-native";
import type { Category } from "../apis/types";
import BackButton from "../components/BackButton";
import EntrySheet from "../components/EntrySheet";
import ManageNamedList from "../components/ManageNamedList";
import ScreenHeader from "../components/ScreenHeader";
import {
  useCategoriesQuery,
  useCreateCategory,
  useDeleteCategory,
  useUpdateCategory,
} from "../hooks/queries/useCategories";
import type { TranslationDictionary } from "../i18n";
import { showApiError } from "../lib/toast";
import { makeStyles, useTheme } from "../theme/ThemeProvider";
import { radius, size, space, text } from "../theme/tokens";

type ManageCategoriesScreenProps = {
  t: TranslationDictionary;
  /** Which category set to manage — `INGREDIENT` today, `RECIPE` later. */
  type?: "INGREDIENT" | "RECIPE";
};

export default function ManageCategoriesScreen({
  t,
  type = "INGREDIENT",
}: ManageCategoriesScreenProps) {
  const styles = useStyles();
  const { color } = useTheme();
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

  const [helpOpen, setHelpOpen] = useState(false);
  const showNonFood = type === "INGREDIENT";

  const handleToggleNonFood = async (category: Category) => {
    try {
      await updateCategoryMutation.mutateAsync({
        id: category.id,
        payload: { isNonFood: !category.isNonFood },
      });
    } catch (error) {
      showApiError(error, t.common.errors.requestFailed);
    }
  };

  const renderNonFoodChip = (category: Category) => {
    const on = Boolean(category.isNonFood);
    return (
      <Pressable
        onPress={() => void handleToggleNonFood(category)}
        disabled={submitting}
        hitSlop={space.md}
        accessibilityRole="switch"
        accessibilityState={{ checked: on, disabled: submitting }}
        style={({ pressed }) => [
          styles.chip,
          on ? styles.chipOn : styles.chipOff,
          pressed && styles.chipPressed,
        ]}
      >
        <MaterialCommunityIcons
          name={on ? "check" : "plus"}
          size={size.icon}
          color={color.ink}
        />
        <Text style={styles.chipLabel}>{t.manageCategories.nonFoodToggle}</Text>
      </Pressable>
    );
  };

  return (
    <View style={styles.container}>
      <ScreenHeader
        title={t.manageCategories.title}
        leading={
          <BackButton fallbackHref="/settings" label={t.common.back} onBand />
        }
      />
      <View style={styles.body}>
        {showNonFood ? (
          <Pressable
            onPress={() => setHelpOpen(true)}
            accessibilityRole="button"
            style={styles.hintRow}
          >
            <MaterialCommunityIcons
              name="help-circle-outline"
              size={size.icon}
              color={color.inkMuted}
            />
            <Text style={styles.hintText}>
              {t.manageCategories.nonFoodHint}
            </Text>
          </Pressable>
        ) : null}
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
          renderItemExtra={showNonFood ? renderNonFoodChip : undefined}
        />
      </View>
      <EntrySheet
        visible={helpOpen}
        title={t.manageCategories.nonFoodTitle}
        subtitle={t.manageCategories.nonFoodExplanation}
        onClose={() => setHelpOpen(false)}
        closeLabel={t.common.close}
        actions={[]}
      />
    </View>
  );
}

const useStyles = makeStyles((color) => ({
  container: {
    flex: 1,
    backgroundColor: color.ground,
  },
  body: {
    flex: 1,
    paddingHorizontal: space.lg,
    paddingTop: space.md,
    paddingBottom: space.md,
  },
  hintRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.xs,
    marginBottom: space.md,
  },
  hintText: {
    ...text.label,
    color: color.inkMuted,
  },
  chip: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    gap: space.xs,
    marginTop: space.xs,
    paddingHorizontal: space.sm,
    paddingVertical: space.xs,
    borderRadius: radius.sm,
    borderWidth: size.border,
  },
  chipOff: {
    backgroundColor: color.ground,
    borderColor: color.controlBorder,
  },
  chipOn: {
    backgroundColor: color.tint,
    borderColor: color.tint,
  },
  chipPressed: {
    backgroundColor: color.tintPressed,
  },
  chipLabel: {
    ...text.label,
    color: color.ink,
  },
}));
