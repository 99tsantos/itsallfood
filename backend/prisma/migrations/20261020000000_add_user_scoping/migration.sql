-- Scope all top-level data to a Supabase user id.
-- Existing rows are intentionally wiped: userId is required from day one and
-- the production database reset was approved as part of this change.

TRUNCATE TABLE
    "CookLog",
    "RecipeIngredient",
    "RecipeStep",
    "Recipe",
    "ShoppingListEntry",
    "ShoppingList",
    "PantryEntry",
    "IngredientPrice",
    "Ingredient",
    "Category",
    "Supermarket"
CASCADE;

ALTER TABLE "Ingredient" ADD COLUMN "userId" TEXT NOT NULL;
DROP INDEX IF EXISTS "Ingredient_nameKey_key";
CREATE UNIQUE INDEX "Ingredient_userId_nameKey_key" ON "Ingredient"("userId", "nameKey");

ALTER TABLE "Category" ADD COLUMN "userId" TEXT NOT NULL;
DROP INDEX IF EXISTS "Category_type_nameKey_key";
CREATE UNIQUE INDEX "Category_userId_type_nameKey_key" ON "Category"("userId", "type", "nameKey");

ALTER TABLE "Supermarket" ADD COLUMN "userId" TEXT NOT NULL;
DROP INDEX IF EXISTS "Supermarket_nameKey_key";
CREATE UNIQUE INDEX "Supermarket_userId_nameKey_key" ON "Supermarket"("userId", "nameKey");

ALTER TABLE "PantryEntry" ADD COLUMN "userId" TEXT NOT NULL;
CREATE INDEX "PantryEntry_userId_idx" ON "PantryEntry"("userId");

ALTER TABLE "ShoppingList" ADD COLUMN "userId" TEXT NOT NULL;
CREATE INDEX "ShoppingList_userId_idx" ON "ShoppingList"("userId");

ALTER TABLE "Recipe" ADD COLUMN "userId" TEXT NOT NULL;
CREATE INDEX "Recipe_userId_idx" ON "Recipe"("userId");
