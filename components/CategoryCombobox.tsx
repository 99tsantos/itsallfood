import { useEffect } from "react";

import type { Category, CategoryType } from "../apis/types";
import {
  useCategoriesQuery,
  useCreateCategory,
} from "../hooks/queries/useCategories";
import { getActiveTranslations } from "../i18n";
import { showApiError } from "../lib/toast";
import SearchComboboxWithCreate from "./SearchComboboxWithCreate";

type CategoryComboboxProps = {
  type: CategoryType;
  value: string;
  onChangeText: (value: string) => void;
  selectedId?: string | null;
  onSelect: (category: Category | null) => void;
  placeholder?: string;
  createLabel?: (name: string) => string;
};

export default function CategoryCombobox({
  type,
  value,
  onChangeText,
  selectedId,
  onSelect,
  placeholder,
  createLabel,
}: CategoryComboboxProps) {
  // Shared cache: a category created here shows up in Settings and in the
  // other pickers without a reload.
  const { data: categories = [], error } = useCategoriesQuery(type);
  const createCategoryMutation = useCreateCategory();

  useEffect(() => {
    if (error) {
      showApiError(error, getActiveTranslations().common.errors.requestFailed);
    }
  }, [error]);

  // Errors are caught and shown by SearchComboboxWithCreate.
  const handleCreate = async (name: string) => {
    const created = await createCategoryMutation.mutateAsync({
      name: name.trim(),
      type,
    });
    onSelect(created);
  };

  return (
    <SearchComboboxWithCreate<Category>
      value={value}
      onChangeText={(text) => {
        onChangeText(text);
        if (selectedId) {
          onSelect(null);
        }
      }}
      items={categories}
      onSelect={onSelect}
      onCreate={handleCreate}
      placeholder={placeholder}
      createLabel={createLabel}
      excludeIds={[]}
    />
  );
}
