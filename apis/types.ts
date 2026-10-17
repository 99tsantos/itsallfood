export type CategoryType = "INGREDIENT" | "RECIPE";

export type Category = {
  id: string;
  type: CategoryType;
  name: string;
};

export type Supermarket = {
  id: string;
  name: string;
};

export type BaseIngredient = {
  id: string;
  name: string;
  /**
   * Legacy string column — dropped from the DB. Kept optional so older payloads
   * don't break; prefer `categoryRef` for the live category.
   */
  category?: string | null;
  /** Live category, joined from the `Category` table via `categoryId`. */
  categoryRef?: Category | null;
  categoryId?: string | null;
  /** Global staple flag + optional rebuy floor (see PantryScreen nudge). */
  isStaple?: boolean;
  stapleFloorQty?: number | null;
  stapleFloorUnit?: string | null;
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
