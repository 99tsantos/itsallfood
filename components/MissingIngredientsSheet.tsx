import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useEffect, useState } from "react";
import { Pressable, Text, View } from "react-native";

import type { RecipeIngredient } from "../apis/recipes";
import type { TranslationDictionary } from "../i18n";
import { formatEntryQuantity } from "../lib/units";
import { makeStyles, useTheme } from "../theme/ThemeProvider";
import { radius, size, space, text } from "../theme/tokens";
import EntryAmountEditor, { type EntryAmount } from "./EntryAmountEditor";
import EntrySheet from "./EntrySheet";

export type MissingListAmount = {
  ingredientId: string;
  quantity: number | null;
  unit: string | null;
  note: string | null;
};

/**
 * Per-row choice. `quantity` 0 means the row is skipped; with `noAmount`
 * the quantity is kept so unticking the box brings it back.
 */
type RowChoice = {
  quantity: number;
  unit: string | null;
  note: string | null;
  noAmount: boolean;
};

type MissingIngredientsSheetProps = {
  visible: boolean;
  t: TranslationDictionary;
  title: string;
  subtitle?: string | null;
  /** Recipe rows that aren't in the pantry. */
  items: RecipeIngredient[];
  /** Rows already on the shopping list are shown but can't be added again. */
  isOnList: (ingredientId: string) => boolean;
  saving?: boolean;
  onClose: () => void;
  onConfirm: (amounts: MissingListAmount[]) => void;
  /** Shown as a second button when the sheet is opened from a recipe card. */
  onOpenRecipe?: () => void;
};

const roundQuantity = (value: number) => Math.round(value * 100) / 100;

const defaultChoice = (ri: RecipeIngredient): RowChoice => ({
  quantity: ri.quantity ?? 0,
  unit: ri.unit ?? null,
  note: ri.note ?? null,
  noAmount: ri.quantity == null,
});

/** Steps by the recipe amount while the recipe's unit is kept, else by 1. */
const stepFor = (ri: RecipeIngredient, choice: RowChoice) =>
  ri.quantity != null && choice.unit === (ri.unit ?? null) ? ri.quantity : 1;

/**
 * What a recipe still needs, pantry-style: each row has a − amount + stepper
 * (starting at the recipe's amount) and a "no amount" box. Stepping below
 * one step skips the row. Tapping the amount swaps the sheet to the amount
 * editor for that row, then back to the list.
 */
export default function MissingIngredientsSheet({
  visible,
  t,
  title,
  subtitle,
  items,
  isOnList,
  saving = false,
  onClose,
  onConfirm,
  onOpenRecipe,
}: MissingIngredientsSheetProps) {
  const styles = useStyles();
  const { color } = useTheme();
  const [choices, setChoices] = useState<Record<string, RowChoice>>({});
  const [editingId, setEditingId] = useState<string | null>(null);

  // Start from the recipe amounts every time the sheet opens.
  useEffect(() => {
    if (visible) {
      setChoices({});
      setEditingId(null);
    }
  }, [visible]);

  const choiceFor = (ri: RecipeIngredient) =>
    choices[ri.id] ?? defaultChoice(ri);

  const updateChoice = (ri: RecipeIngredient, next: Partial<RowChoice>) =>
    setChoices((current) => ({
      ...current,
      [ri.id]: { ...(current[ri.id] ?? defaultChoice(ri)), ...next },
    }));

  const addable = items.filter((ri) => {
    if (isOnList(ri.ingredientId)) return false;
    const choice = choiceFor(ri);
    return choice.noAmount || choice.quantity > 0;
  });

  const handleConfirm = () => {
    onConfirm(
      addable.map((ri) => {
        const choice = choiceFor(ri);
        const tracked = !choice.noAmount && choice.quantity > 0;
        return {
          ingredientId: ri.ingredientId,
          quantity: tracked ? choice.quantity : null,
          unit: tracked ? choice.unit : null,
          note: choice.note,
        };
      }),
    );
  };

  const editingRow = editingId
    ? items.find((ri) => ri.id === editingId)
    : undefined;

  if (editingRow) {
    const choice = choiceFor(editingRow);
    const initial: EntryAmount = {
      quantity: choice.noAmount
        ? null
        : choice.quantity > 0
          ? choice.quantity
          : (editingRow.quantity ?? null),
      unit: choice.unit,
      note: choice.note,
    };
    const handleSaveAmount = (amount: EntryAmount) => {
      updateChoice(
        editingRow,
        amount.quantity == null
          ? { noAmount: true, note: amount.note }
          : {
              quantity: amount.quantity,
              unit: amount.unit,
              note: amount.note,
              noAmount: false,
            },
      );
      setEditingId(null);
    };

    return (
      <EntrySheet
        visible={visible}
        title={editingRow.ingredient?.name ?? t.common.ingredientFallback}
        subtitle={t.common.editAmount}
        // Back or the backdrop returns to the list rather than closing it.
        onClose={() => setEditingId(null)}
        closeLabel={t.common.close}
        actions={[]}
        contentKey={editingRow.id}
      >
        <EntryAmountEditor
          key={editingRow.id}
          t={t}
          initial={initial}
          onSave={handleSaveAmount}
          onCancel={() => setEditingId(null)}
        />
      </EntrySheet>
    );
  }

  return (
    <EntrySheet
      visible={visible}
      title={title}
      subtitle={subtitle}
      onClose={onClose}
      closeLabel={t.common.close}
      actions={[]}
      contentKey="list"
    >
      {items.map((ri) => {
        const name = ri.ingredient?.name ?? t.common.ingredientFallback;
        const onList = isOnList(ri.ingredientId);
        const choice = choiceFor(ri);
        const step = stepFor(ri, choice);
        const skipped = !choice.noAmount && choice.quantity <= 0;
        // The box only makes sense when there's an amount to fall back to.
        const hasAmount = choice.quantity > 0 || ri.quantity != null;
        const valueText = skipped
          ? t.recipes.skipped
          : formatEntryQuantity(choice.quantity, choice.unit, {
              qb: t.units.qb,
              times: t.units.times,
            });

        return (
          <View key={ri.id} style={styles.row}>
            <View style={styles.rowText}>
              <Text style={[styles.name, skipped && styles.nameSkipped]}>
                {name}
              </Text>
              {!onList && hasAmount ? (
                <Pressable
                  onPress={() =>
                    updateChoice(ri, {
                      noAmount: !choice.noAmount,
                      // Unticking a skipped row brings it back at one step.
                      quantity: choice.quantity > 0 ? choice.quantity : step,
                    })
                  }
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: choice.noAmount }}
                  hitSlop={space.md}
                  style={styles.checkbox}
                >
                  <MaterialCommunityIcons
                    name={
                      choice.noAmount
                        ? "checkbox-marked"
                        : "checkbox-blank-outline"
                    }
                    size={18}
                    color={color.ink}
                  />
                  <Text style={styles.checkboxText}>{t.recipes.noAmount}</Text>
                </Pressable>
              ) : null}
            </View>

            {onList ? (
              <Text style={styles.tag}>{t.shoppingList.alreadyInList}</Text>
            ) : !choice.noAmount ? (
              <View style={styles.stepper}>
                <Pressable
                  onPress={() =>
                    updateChoice(ri, {
                      quantity: Math.max(
                        0,
                        roundQuantity(choice.quantity - step),
                      ),
                    })
                  }
                  disabled={skipped}
                  accessibilityRole="button"
                  accessibilityState={{ disabled: skipped }}
                  accessibilityLabel={`− ${name}`}
                  style={styles.stepperButton}
                >
                  <MaterialCommunityIcons
                    name="minus"
                    size={18}
                    color={skipped ? color.inkPlaceholder : color.ink}
                  />
                </Pressable>
                <Pressable
                  onPress={() => setEditingId(ri.id)}
                  accessibilityRole="button"
                  accessibilityLabel={`${t.common.editAmount}: ${valueText}`}
                >
                  <Text style={styles.stepperValue}>{valueText}</Text>
                </Pressable>
                <Pressable
                  onPress={() =>
                    updateChoice(ri, {
                      quantity: roundQuantity(choice.quantity + step),
                    })
                  }
                  accessibilityRole="button"
                  accessibilityLabel={`+ ${name}`}
                  style={styles.stepperButton}
                >
                  <MaterialCommunityIcons
                    name="plus"
                    size={18}
                    color={color.ink}
                  />
                </Pressable>
              </View>
            ) : !hasAmount ? (
              // No recipe amount and no box: the chip opens the editor.
              <Pressable
                onPress={() => setEditingId(ri.id)}
                accessibilityRole="button"
                accessibilityLabel={`${t.common.editAmount}: ${name}`}
                hitSlop={space.sm}
                style={styles.noAmountChip}
              >
                <Text style={styles.tag}>{t.recipes.noAmount}</Text>
              </Pressable>
            ) : null}
          </View>
        );
      })}

      <View style={styles.actions}>
        {addable.length > 0 ? (
          <Pressable
            onPress={handleConfirm}
            disabled={saving}
            accessibilityRole="button"
            style={[styles.primary, saving && styles.primaryDisabled]}
          >
            <Text style={styles.primaryText}>
              {saving
                ? t.common.saving
                : t.recipes.addToListCount.replace(
                    "{count}",
                    String(addable.length),
                  )}
            </Text>
          </Pressable>
        ) : null}
        {onOpenRecipe ? (
          <Pressable
            onPress={onOpenRecipe}
            accessibilityRole="button"
            style={styles.secondary}
          >
            <Text style={styles.secondaryText}>{t.recipes.openRecipe}</Text>
          </Pressable>
        ) : null}
      </View>
    </EntrySheet>
  );
}

const useStyles = makeStyles((color) => ({
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.md,
    minHeight: 60,
    paddingVertical: space.sm,
    borderBottomWidth: size.hairline,
    borderBottomColor: color.line,
  },
  rowText: {
    flex: 1,
    gap: space.xs,
  },
  name: {
    ...text.bodyStrong,
    color: color.ink,
  },
  nameSkipped: {
    color: color.inkMuted,
    textDecorationLine: "line-through",
  },
  checkbox: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    gap: space.xs,
  },
  checkboxText: {
    ...text.caption,
    color: color.inkMuted,
  },
  tag: {
    ...text.label,
    color: color.inkMuted,
  },
  noAmountChip: {
    borderWidth: size.border,
    borderColor: color.controlBorder,
    borderRadius: radius.sm,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  stepper: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: size.border,
    borderColor: color.controlBorder,
    borderRadius: radius.sm,
  },
  stepperButton: {
    width: size.touch,
    height: size.touch,
    alignItems: "center",
    justifyContent: "center",
  },
  stepperValue: {
    ...text.label,
    color: color.ink,
    minWidth: 44,
    textAlign: "center",
    paddingVertical: 8,
  },
  actions: {
    gap: space.sm,
    marginTop: space.lg,
  },
  primary: {
    backgroundColor: color.accent,
    borderRadius: radius.sm,
    minHeight: size.touch,
    alignItems: "center",
    justifyContent: "center",
  },
  primaryDisabled: {
    opacity: 0.6,
  },
  primaryText: {
    ...text.button,
    color: color.onAccent,
  },
  secondary: {
    borderRadius: radius.sm,
    borderWidth: size.border,
    borderColor: color.controlBorder,
    minHeight: size.touch,
    alignItems: "center",
    justifyContent: "center",
  },
  secondaryText: {
    ...text.button,
    color: color.ink,
  },
}));
