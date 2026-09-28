export type CategoryType = "INGREDIENT" | "RECIPE";

export type Category = {
  id: string;
  type: CategoryType;
  name: string;
};

export type BaseIngredient = {
  id: string;
  name: string;
  category?: string | null;
  unit?: string | null;
};

export type IngredientStatus = {
  inPantry: boolean;
  inShoppingList: boolean;
};

export type TabId =
  | "ingredients"
  | "shopping-list"
  | "pantry"
  | "recipes"
  | "settings";
