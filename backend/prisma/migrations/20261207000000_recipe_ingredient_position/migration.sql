-- Recipe ingredient lines keep the order the form sent. Existing rows start
-- at 0 and fall back to id order (cuids sort by creation time).
ALTER TABLE "RecipeIngredient" ADD COLUMN "position" INTEGER NOT NULL DEFAULT 0;
