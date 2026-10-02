import {
  getIngredientPriceEntriesFromForm,
  type IngredientFormState,
} from "../components/IngredientModal";
import { parsePriceInput } from "./parsePrice";

export const emptyIngredientForm: IngredientFormState = {
  name: "",
  unit: "",
  category: "",
  categoryId: "",
  price: "",
  supermarket: "",
  prices: [],
};

export const getDraftPriceError = (
  form: IngredientFormState,
): boolean => {
  const draftSupermarket = form.supermarket.trim();
  const draftPrice = form.price.trim();
  if (!draftSupermarket && !draftPrice) return false;
  if (!draftSupermarket || !draftPrice) return false;
  return parsePriceInput(draftPrice) === null;
};

export const normalizeIngredientPayload = (
  form: IngredientFormState,
  mode: "create" | "edit" = "create",
) => {
  const normalizedPriceEntries = getIngredientPriceEntriesFromForm(form)
    .map(({ supermarket, price }) => ({
      supermarket: supermarket.trim(),
      price: parsePriceInput(price),
    }))
    .filter(
      (entry): entry is { supermarket: string; price: number } =>
        Boolean(entry.supermarket) &&
        entry.price !== null &&
        entry.price >= 0,
    );

  const emptyToValue = (value: string) => {
    const trimmed = value.trim();
    if (trimmed) return trimmed;
    return mode === "edit" ? null : undefined;
  };

  const emptyIdToValue = (value: string) => {
    const trimmed = value.trim();
    if (trimmed) return trimmed;
    return mode === "edit" ? null : undefined;
  };

  return {
    name: form.name.trim(),
    unit: emptyToValue(form.unit),
    category: emptyToValue(form.category),
    categoryId: emptyIdToValue(form.categoryId),
    prices: normalizedPriceEntries,
  };
};
