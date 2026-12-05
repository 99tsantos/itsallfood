import { useEffect, useState } from "react";
import type { StyleProp, ViewStyle } from "react-native";

import { createSupermarket, getSupermarkets } from "../apis/supermarkets";
import type { Supermarket } from "../apis/types";
import SearchComboboxWithCreate from "./SearchComboboxWithCreate";

type SupermarketComboboxProps = {
  value: string;
  onChangeText: (value: string) => void;
  selectedId?: string | null;
  onSelect: (supermarket: Supermarket | null) => void;
  placeholder?: string;
  createLabel?: (name: string) => string;
  style?: StyleProp<ViewStyle>;
};

export default function SupermarketCombobox({
  value,
  onChangeText,
  selectedId,
  onSelect,
  placeholder,
  createLabel,
  style,
}: SupermarketComboboxProps) {
  const [supermarkets, setSupermarkets] = useState<Supermarket[]>([]);

  useEffect(() => {
    const load = async () => {
      try {
        setSupermarkets(await getSupermarkets());
      } catch (error) {
        console.error(error);
      }
    };
    void load();
  }, []);

  const handleCreate = async (name: string) => {
    const created = await createSupermarket({ name: name.trim() });
    setSupermarkets((current) =>
      [...current, created].sort((a, b) => a.name.localeCompare(b.name)),
    );
    onSelect(created);
  };

  return (
    <SearchComboboxWithCreate<Supermarket>
      value={value}
      onChangeText={(text) => {
        onChangeText(text);
        if (selectedId) {
          onSelect(null);
        }
      }}
      items={supermarkets}
      onSelect={onSelect}
      onCreate={handleCreate}
      placeholder={placeholder}
      createLabel={createLabel}
      excludeIds={[]}
      style={style}
    />
  );
}
