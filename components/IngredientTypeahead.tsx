import { useMemo, useRef, useState } from "react";
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";

import { type Ingredient } from "../apis/ingredients";
import { type TranslationDictionary } from "../i18n";
import { colors } from "../theme/colors";

type IngredientTypeaheadProps = {
  t: TranslationDictionary;
  ingredients: Ingredient[];
  value: string;
  onChangeText: (value: string) => void;
  onSelect: (ingredient: Ingredient) => void;
  onCreate: (name: string) => Promise<Ingredient | null>;
  maxResults?: number;
  disabled?: boolean;
  excludeIds?: string[];
};

export default function IngredientTypeahead({
  t,
  ingredients,
  value,
  onChangeText,
  onSelect,
  onCreate,
  maxResults = 10,
  disabled = false,
  excludeIds = [],
}: IngredientTypeaheadProps) {
  const [creatingName, setCreatingName] = useState<string | null>(null);
  const lastCreatedNameRef = useRef<string | null>(null);

  const excludedIds = useMemo(() => new Set(excludeIds), [excludeIds]);

  const normalizedQuery = value.trim().toLowerCase();

  const filteredIngredients = useMemo(() => {
    if (!normalizedQuery) {
      return [];
    }

    return ingredients
      .filter((ingredient) =>
        ingredient.name.toLowerCase().includes(normalizedQuery),
      )
      .filter((ingredient) => !excludedIds.has(ingredient.id))
      .slice(0, maxResults);
  }, [excludedIds, ingredients, maxResults, normalizedQuery]);

  const shouldShowCreateOption =
    normalizedQuery.length > 0 &&
    !filteredIngredients.some(
      (ingredient) => ingredient.name.toLowerCase() === normalizedQuery,
    );

  const handleCreate = async () => {
    const trimmedName = value.trim();
    if (!trimmedName || creatingName === trimmedName) {
      return;
    }

    lastCreatedNameRef.current = trimmedName;
    setCreatingName(trimmedName);

    try {
      const createdIngredient = await onCreate(trimmedName);
      if (createdIngredient) {
        onSelect(createdIngredient);
      }
    } finally {
      setCreatingName(null);
      if (lastCreatedNameRef.current === trimmedName) {
        lastCreatedNameRef.current = null;
      }
    }
  };

  return (
    <View style={styles.searchCard}>
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={t.common.searchIngredients}
        placeholderTextColor={colors.darkNavyPlaceholder}
        style={styles.searchInput}
        autoCapitalize="none"
        autoCorrect={false}
        editable={!disabled}
      />

      {normalizedQuery.length > 0 ? (
        <View style={styles.searchResults}>
          {filteredIngredients.length > 0
            ? filteredIngredients.map((ingredient) => (
                <Pressable
                  key={ingredient.id}
                  onPress={() => onSelect(ingredient)}
                  disabled={disabled}
                  style={styles.searchRow}
                >
                  <View style={styles.searchRowText}>
                    <Text style={styles.searchName}>{ingredient.name}</Text>
                    <Text style={styles.searchMeta}>
                      {ingredient.category || t.common.uncategorized}
                    </Text>
                  </View>

                  <Text style={styles.actionPill}>+</Text>
                </Pressable>
              ))
            : null}

          {shouldShowCreateOption ? (
            <Pressable
              onPress={handleCreate}
              disabled={disabled || creatingName === value.trim()}
              style={[styles.searchRow, styles.createRow]}
            >
              <View style={styles.searchRowText}>
                <Text style={styles.searchName}>
                  + {t.common.createIngredient} '{value.trim()}'
                </Text>
              </View>
              <Text style={styles.actionPill}>
                {creatingName === value.trim() ? t.common.loading : "+"}
              </Text>
            </Pressable>
          ) : null}

          {!filteredIngredients.length && !shouldShowCreateOption ? (
            <Text style={styles.emptyText}>{t.common.noIngredientsFound}</Text>
          ) : null}
        </View>
      ) : null}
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
  emptyText: {
    color: colors.mutedGray,
    fontSize: 13,
    textAlign: "center",
    paddingVertical: 8,
  },
});
