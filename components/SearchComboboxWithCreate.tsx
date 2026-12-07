import { useMemo, useState } from "react";
import {
  Pressable,
  type StyleProp,
  Text,
  TextInput,
  View,
  type ViewStyle,
} from "react-native";

import { getActiveTranslations } from "../i18n";
import { normalizeName } from "../lib/normalizeName";
import { showApiError } from "../lib/toast";
import { makeStyles, useTheme } from "../theme/ThemeProvider";
import { radius, size, space, text } from "../theme/tokens";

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
  style?: StyleProp<ViewStyle>;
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
  style,
}: SearchComboboxWithCreateProps<T>) {
  const styles = useStyles();
  const { color } = useTheme();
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
    } catch (error) {
      // Create hooks opt out of the global mutation toast, so report here
      // instead of leaving an unhandled rejection and a silent no-op.
      showApiError(error, getActiveTranslations().common.errors.requestFailed);
    } finally {
      setCreating(false);
    }
  };

  if (!normalizedQuery) {
    return (
      <View style={[styles.searchCard, style]}>
        <TextInput
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor={color.inkPlaceholder}
          style={styles.searchInput}
          autoCapitalize="none"
          autoCorrect={false}
          editable={!disabled}
        />
      </View>
    );
  }

  return (
    <View style={[styles.searchCard, style]}>
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={color.inkPlaceholder}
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
              accessibilityRole="button"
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
            accessibilityRole="button"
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

const useStyles = makeStyles((color) => ({
  // Bare input like IngredientTypeahead, so every picker reads the same.
  searchCard: {
    marginBottom: space.lg,
  },
  searchInput: {
    ...text.body,
    backgroundColor: color.ground,
    borderWidth: size.border,
    borderColor: color.controlBorder,
    borderRadius: radius.md,
    paddingHorizontal: space.md,
    paddingVertical: space.sm,
    color: color.ink,
  },
  searchResults: {
    marginTop: space.sm,
    gap: space.sm,
  },
  searchRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderWidth: size.hairline,
    borderColor: color.line,
    borderRadius: radius.md,
    paddingHorizontal: space.md,
    paddingVertical: space.sm,
    backgroundColor: color.ground,
  },
  createRow: {
    borderColor: color.controlBorder,
    backgroundColor: color.tint,
  },
  searchRowText: {
    flex: 1,
    marginRight: space.md,
  },
  searchName: {
    ...text.bodyStrong,
    color: color.ink,
  },
  searchMeta: {
    ...text.caption,
    marginTop: 2,
    color: color.inkMuted,
  },
  actionPill: {
    ...text.heading,
    color: color.ink,
    minWidth: 18,
    textAlign: "center",
  },
  statusPill: {
    ...text.label,
    backgroundColor: color.ground,
    borderRadius: radius.sm,
    borderWidth: size.hairline,
    borderColor: color.line,
    color: color.ink,
    paddingHorizontal: space.sm,
    paddingVertical: space.xs,
    overflow: "hidden",
  },
  emptyText: {
    ...text.caption,
    color: color.inkMuted,
    textAlign: "center",
    paddingVertical: space.sm,
  },
}));
