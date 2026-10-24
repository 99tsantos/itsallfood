-- AlterTable
ALTER TABLE "RecipeIngredient" ADD COLUMN     "note" TEXT,
ADD COLUMN     "unit" TEXT,
ALTER COLUMN "quantity" DROP NOT NULL,
ALTER COLUMN "quantity" DROP DEFAULT;

-- AlterTable
ALTER TABLE "Supermarket" ALTER COLUMN "updatedAt" DROP DEFAULT;

-- CreateIndex
CREATE INDEX "Recipe_categoryId_idx" ON "Recipe"("categoryId");
