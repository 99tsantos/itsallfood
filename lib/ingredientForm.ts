import type { IngredientFormState } from "../components/IngredientModal";
// PRICE_HIDDEN: price helpers are unused while the price/supermarket UI is hidden.
// import {
//   getIngredientPriceEntriesFromForm,
//   type IngredientFormState,
// } from "../components/IngredientModal";
// import { parsePriceInput } from "./parsePrice";

export const emptyIngredientForm: IngredientFormState = {
  name: "",
  unit: "",
  category: "",
  categoryId: "",
  // PRICE_HIDDEN: price/supermarket fields stay live but empty for now.
  price: "",
  supermarket: "",
  prices: [],
};

export const getDraftPriceError = (
  form: IngredientFormState,
): boolean => {
  // PRICE_HIDDEN: no draft price UI, so no draft price errors.
  void form;
  return false;
  // const draftSupermarket = form.supermarket.trim();
  // const draftPrice = form.price.trim();
  // if (!draftSupermarket && !draftPrice) return false;
  // if (!draftSupermarket || !draftPrice) return false;
  // return parsePriceInput(draftPrice) === null;
};

export const normalizeIngredientPayload = (
  form: IngredientFormState,
  mode: "create" | "edit" = "create",
) => {
  // PRICE_HIDDEN: prices are not collected in the UI, so always send an empty
  // list. The backend treats a missing/empty `prices` as a no-op, so existing
  // stored prices are untouched.
  const normalizedPriceEntries: { supermarketId: string; price: number }[] = [];
  // const normalizedPriceEntries = getIngredientPriceEntriesFromForm(form)
  //   .map(({ supermarket, price }) => ({
  //     supermarket: supermarket.trim(),
  //     price: parsePriceInput(price),
  //   }))
  //   .filter(
  //     (entry): entry is { supermarket: string; price: number } =>
  //       Boolean(entry.supermarket) &&
  //       entry.price !== null &&
  //       entry.price >= 0,
  //   );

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
    // The backend only stores `categoryId`; the combobox name is UI-only.
    categoryId: emptyIdToValue(form.categoryId),
    prices: normalizedPriceEntries,
  };
};
