import { useEffect, useState } from "react";

import { createCategory, getCategories } from "../apis/categories";
import type { Category, CategoryType } from "../apis/types";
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
  const [categories, setCategories] = useState<Category[]>([]);

  useEffect(() => {
    const load = async () => {
      try {
        setCategories(await getCategories(type));
      } catch (error) {
        console.error(error);
      }
    };
    void load();
  }, [type]);

  const handleCreate = async (name: string) => {
    const created = await createCategory({ name: name.trim(), type });
    setCategories((current) =>
      [...current, created].sort((a, b) => a.name.localeCompare(b.name)),
    );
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
