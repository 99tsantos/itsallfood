import { useMemo, useRef, useState } from "react";
import {
  Pressable,
  type StyleProp,
  Text,
  TextInput,
  View,
  type ViewStyle,
} from "react-native";

import type { Ingredient } from "../apis/ingredients";
import type { IngredientStatus } from "../apis/types";
import type { TranslationDictionary } from "../i18n";
import { normalizeName } from "../lib/normalizeName";
import { makeStyles, useTheme } from "../theme/ThemeProvider";
import { fontFamily, radius, size } from "../theme/tokens";

type IngredientStatusMap = Record<string, IngredientStatus>;

export type TypeaheadContext =
  | "pantry"
  | "shopping-list"
  | "recipe"
  | "expense";

type IngredientTypeaheadProps = {
  t: TranslationDictionary;
  ingredients: Ingredient[];
  value: string;
  onChangeText: (value: string) => void;
  onSelect: (ingredient: Ingredient) => void;
  onCreate: (name: string) => void | Promise<void>;
  maxResults?: number;
  disabled?: boolean;
  excludeIds?: string[];
  statusMap?: IngredientStatusMap;
  context?: TypeaheadContext;
  style?: StyleProp<ViewStyle>;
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
  statusMap = {},
  context = "pantry",
  style,
}: IngredientTypeaheadProps) {
  const styles = useStyles();
  const { color } = useTheme();
  const [creatingName, setCreatingName] = useState<string | null>(null);
  const lastCreatedNameRef = useRef<string | null>(null);

  const excludedIds = useMemo(() => new Set(excludeIds), [excludeIds]);

  const normalizedQuery = normalizeName(value);

  const exactMatchExists = useMemo(
    () =>
      normalizedQuery.length > 0 &&
      ingredients.some(
        (ingredient) => normalizeName(ingredient.name) === normalizedQuery,
      ),
    [ingredients, normalizedQuery],
  );

  const filteredIngredients = useMemo(() => {
    if (!normalizedQuery) {
      return [];
    }

    // Recipes never call for bin bags: non-food products stay out of recipe
    // search (still counted by exactMatchExists, so no duplicate gets created).
    const matches = ingredients.filter(
      (ingredient) =>
        !(context === "recipe" && ingredient.categoryRef?.isNonFood) &&
        normalizeName(ingredient.name).includes(normalizedQuery),
    );

    matches.sort((a, b) => {
      const aKey = normalizeName(a.name);
      const bKey = normalizeName(b.name);
      const aPrefix = aKey.startsWith(normalizedQuery) ? 0 : 1;
      const bPrefix = bKey.startsWith(normalizedQuery) ? 0 : 1;
      return aPrefix - bPrefix;
    });

    return matches.slice(0, maxResults);
  }, [context, ingredients, maxResults, normalizedQuery]);

  const shouldShowCreateOption =
    normalizedQuery.length > 0 && !exactMatchExists;

  const handleCreate = async () => {
    const trimmedName = value.trim();
    if (!trimmedName || creatingName === trimmedName) {
      return;
    }

    lastCreatedNameRef.current = trimmedName;
    setCreatingName(trimmedName);

    try {
      await onCreate(trimmedName);
    } finally {
      setCreatingName(null);
      if (lastCreatedNameRef.current === trimmedName) {
        lastCreatedNameRef.current = null;
      }
    }
  };

  return (
    <View style={[styles.searchCard, style]}>
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={
          context === "recipe"
            ? t.common.searchIngredients
            : t.products.searchPlaceholder
        }
        placeholderTextColor={color.inkPlaceholder}
        style={styles.searchInput}
        autoCapitalize="none"
        autoCorrect={false}
        editable={!disabled}
      />

      {normalizedQuery.length > 0 ? (
        <View style={styles.searchResults}>
          {filteredIngredients.length > 0
            ? filteredIngredients.map((ingredient) => {
                const ingredientStatus = statusMap[ingredient.id];
                const inPantry = ingredientStatus?.inPantry ?? false;
                const inShoppingList =
                  ingredientStatus?.inShoppingList ?? false;
                const statusLabel =
                  context === "shopping-list"
                    ? inShoppingList
                      ? t.shoppingList.alreadyInList
                      : inPantry
                        ? t.pantry.alreadyInPantry
                        : null
                    : context === "recipe" || context === "expense"
                      ? null
                      : inPantry
                        ? t.pantry.alreadyInPantry
                        : inShoppingList
                          ? t.shoppingList.alreadyInList
                          : null;
                const alreadyAdded = excludedIds.has(ingredient.id);

                return (
                  <Pressable
                    key={ingredient.id}
                    onPress={() => {
                      if (alreadyAdded || disabled) {
                        return;
                      }

                      onSelect(ingredient);
                    }}
                    disabled={disabled}
                    style={styles.searchRow}
                  >
                    <View style={styles.searchRowText}>
                      <Text style={styles.searchName}>{ingredient.name}</Text>
                      <Text style={styles.searchMeta}>
                        {ingredient.categoryRef?.name ||
                          ingredient.category ||
                          t.common.uncategorized}
                      </Text>
                    </View>

                    {statusLabel ? (
                      <Text style={styles.statusPill}>{statusLabel}</Text>
                    ) : (
                      <Text style={styles.actionPill}>+</Text>
                    )}
                  </Pressable>
                );
              })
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

const useStyles = makeStyles((color) => ({
  searchCard: {
    marginBottom: 20,
  },
  searchInput: {
    backgroundColor: color.ground,
    borderWidth: size.border,
    borderColor: color.controlBorder,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 16,
    color: color.ink,
    fontFamily: fontFamily.regular,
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
    borderColor: color.line,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    backgroundColor: color.ground,
  },
  createRow: {
    borderWidth: size.border,
    borderColor: color.controlBorder,
    backgroundColor: color.tint,
  },
  searchRowText: {
    flex: 1,
    marginRight: 12,
  },
  searchName: {
    fontSize: 15,
    fontFamily: fontFamily.semibold,
    color: color.ink,
  },
  searchMeta: {
    marginTop: 2,
    fontSize: 13,
    color: color.inkMuted,
    fontFamily: fontFamily.regular,
  },
  actionPill: {
    fontSize: 18,
    fontFamily: fontFamily.bold,
    color: color.ink,
    minWidth: 18,
    textAlign: "center",
  },
  statusPill: {
    backgroundColor: color.ground,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: color.line,
    color: color.ink,
    fontSize: 13,
    fontFamily: fontFamily.bold,
    paddingHorizontal: 8,
    paddingVertical: 4,
    overflow: "hidden",
  },
  emptyText: {
    color: color.inkMuted,
    fontSize: 13,
    textAlign: "center",
    paddingVertical: 8,
    fontFamily: fontFamily.regular,
  },
}));
