import { useMemo, useState } from "react";
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";

import { normalizeName } from "../lib/normalizeName";
import { colors } from "../theme/colors";

export type ComboboxItem = {
  id: string;
  name: string;
};

type SearchComboboxWithCreateProps<T extends ComboboxItem> = {
  value: string;
  onChangeText: (value: string) => void;
  items: T[];
  onSelect: (item: T) => void;
  onCreate: (name: string) => void | Promise<void>;
  placeholder?: string;
  createLabel?: (name: string) => string;
  getMeta?: (item: T) => string | null;
  getPill?: (item: T) => string | null;
  maxResults?: number;
  disabled?: boolean;
  excludeIds?: string[];
};

export default function SearchComboboxWithCreate<T extends ComboboxItem>({
  value,
  onChangeText,
  items,
  onSelect,
  onCreate,
  placeholder,
  createLabel,
  getMeta,
  getPill,
  maxResults = 10,
  disabled = false,
  excludeIds = [],
}: SearchComboboxWithCreateProps<T>) {
  const [creating, setCreating] = useState(false);

  const excludedIds = useMemo(() => new Set(excludeIds), [excludeIds]);
  const normalizedQuery = normalizeName(value);

  const exactMatchExists = useMemo(
    () =>
      normalizedQuery.length > 0 &&
      items.some((item) => normalizeName(item.name) === normalizedQuery),
    [items, normalizedQuery],
  );

  const filteredItems = useMemo(() => {
    if (!normalizedQuery) {
      return [];
    }

    const matches = items.filter((item) =>
      normalizeName(item.name).includes(normalizedQuery),
    );

    matches.sort((a, b) => {
      const aKey = normalizeName(a.name);
      const bKey = normalizeName(b.name);
      const aPrefix = aKey.startsWith(normalizedQuery) ? 0 : 1;
      const bPrefix = bKey.startsWith(normalizedQuery) ? 0 : 1;
      return aPrefix - bPrefix;
    });

    return matches.slice(0, maxResults);
  }, [items, maxResults, normalizedQuery]);

  const shouldShowCreateOption =
    normalizedQuery.length > 0 && !exactMatchExists;

  const handleCreate = async () => {
    const trimmedName = value.trim();
    if (!trimmedName || creating) {
      return;
    }

    setCreating(true);
    try {
      await onCreate(trimmedName);
    } finally {
      setCreating(false);
    }
  };

  if (!normalizedQuery) {
    return (
      <View style={styles.searchCard}>
        <TextInput
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor={colors.darkNavyPlaceholder}
          style={styles.searchInput}
          autoCapitalize="none"
          autoCorrect={false}
          editable={!disabled}
        />
      </View>
    );
  }

  return (
    <View style={styles.searchCard}>
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={colors.darkNavyPlaceholder}
        style={styles.searchInput}
        autoCapitalize="none"
        autoCorrect={false}
        editable={!disabled}
      />

      <View style={styles.searchResults}>
        {filteredItems.map((item) => {
          const meta = getMeta?.(item) ?? null;
          const pill = getPill?.(item) ?? null;
          const alreadyAdded = excludedIds.has(item.id);

          return (
            <Pressable
              key={item.id}
              onPress={() => {
                if (alreadyAdded || disabled) {
                  return;
                }
                onSelect(item);
              }}
              disabled={disabled}
              style={styles.searchRow}
            >
              <View style={styles.searchRowText}>
                <Text style={styles.searchName}>{item.name}</Text>
                {meta ? <Text style={styles.searchMeta}>{meta}</Text> : null}
              </View>

              {pill ? (
                <Text style={styles.statusPill}>{pill}</Text>
              ) : (
                <Text style={styles.actionPill}>+</Text>
              )}
            </Pressable>
          );
        })}

        {shouldShowCreateOption ? (
          <Pressable
            onPress={handleCreate}
            disabled={disabled || creating}
            style={[styles.searchRow, styles.createRow]}
          >
            <View style={styles.searchRowText}>
              <Text style={styles.searchName}>
                {createLabel
                  ? createLabel(value.trim())
                  : `+ '${value.trim()}'`}
              </Text>
            </View>
            <Text style={styles.actionPill}>+</Text>
          </Pressable>
        ) : null}

        {!filteredItems.length && !shouldShowCreateOption ? (
          <Text style={styles.emptyText}>—</Text>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  searchCard: {
    backgroundColor: colors.white,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: colors.dividerGray,
    padding: 12,
    marginBottom: 18,
  },
  searchInput: {
    backgroundColor: colors.offWhite,
    borderWidth: 1,
    borderColor: colors.dividerGray,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 15,
    color: colors.darkNavy,
  },
  searchResults: {
    marginTop: 10,
    gap: 8,
  },
  searchRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderWidth: 1,
    borderColor: colors.dividerGray,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    backgroundColor: colors.white,
  },
  createRow: {
    borderColor: colors.vividOrange,
    backgroundColor: colors.paleOrange,
  },
  searchRowText: {
    flex: 1,
    marginRight: 12,
  },
  searchName: {
    fontSize: 15,
    fontWeight: "600",
    color: colors.darkNavy,
  },
  searchMeta: {
    marginTop: 2,
    fontSize: 12,
    color: colors.mutedGray,
  },
  actionPill: {
    fontSize: 20,
    fontWeight: "700",
    color: colors.vividOrange,
    minWidth: 18,
    textAlign: "center",
  },
  statusPill: {
    backgroundColor: colors.offWhite,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: colors.dividerGray,
    color: colors.darkNavy,
    fontSize: 11,
    fontWeight: "700",
    paddingHorizontal: 8,
    paddingVertical: 4,
    overflow: "hidden",
  },
  emptyText: {
    color: colors.mutedGray,
    fontSize: 13,
    textAlign: "center",
    paddingVertical: 8,
  },
});
