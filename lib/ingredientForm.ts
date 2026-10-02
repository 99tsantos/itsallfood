import {
  getIngredientPriceEntriesFromForm,
  type IngredientFormState,
} from "../components/IngredientModal";

export const emptyIngredientForm: IngredientFormState = {
  name: "",
  unit: "",
  category: "",
  categoryId: "",
  price: "",
  supermarket: "",
  prices: [],
};

export const normalizeIngredientPayload = (form: IngredientFormState) => {
  const normalizedPriceEntries = getIngredientPriceEntriesFromForm(form)
    .map(({ supermarket, price }) => ({
      supermarket: supermarket.trim(),
      price: Number(price),
    }))
    .filter(
      (entry) =>
        entry.supermarket &&
        Number.isFinite(entry.price) &&
        entry.price >= 0,
    );

  return {
    name: form.name.trim(),
    unit: form.unit.trim() || undefined,
    category: form.category.trim() || undefined,
    categoryId: form.categoryId.trim() || undefined,
    prices: normalizedPriceEntries,
    price:
      form.price.trim() && Number.isFinite(Number(form.price))
        ? Number(form.price)
        : undefined,
    supermarket: form.supermarket.trim() || undefined,
  };
};
