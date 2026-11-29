-- CreateEnum
CREATE TYPE "ExpenseSource" AS ENUM ('ESTIMATE', 'MANUAL', 'RECEIPT');

-- DropIndex
DROP INDEX "IngredientPrice_ingredientId_supermarketId_key";

-- AlterTable: add the observation columns (nullable first, strictened below
-- after the data carry).
ALTER TABLE "IngredientPrice"
ADD COLUMN     "brand" TEXT,
ADD COLUMN     "currency" TEXT,
ADD COLUMN     "isPromo" BOOLEAN,
ADD COLUMN     "observedAt" TIMESTAMP(3),
ADD COLUMN     "packQty" DOUBLE PRECISION,
ADD COLUMN     "packUnit" TEXT,
ADD COLUMN     "priceMinor" INTEGER;

-- Data carry: existing upsert-style single prices become EUR observations.
-- (Old rows only carried a major-unit Float price; minor units are 2-decimal
-- EUR cents, and `updatedAt` doubles as the observation timestamp.)
UPDATE "IngredientPrice"
SET "priceMinor" = ROUND("price" * 100)::int,
    "currency" = 'EUR',
    "observedAt" = "updatedAt";

-- AlterTable: drop the legacy upsert columns.
ALTER TABLE "IngredientPrice" DROP COLUMN "price",
DROP COLUMN "updatedAt";

-- Stricten after carry.
ALTER TABLE "IngredientPrice" ALTER COLUMN "currency" SET NOT NULL,
ALTER COLUMN "observedAt" SET NOT NULL,
ALTER COLUMN "priceMinor" SET NOT NULL;

-- AlterTable
ALTER TABLE "ShoppingList" ADD COLUMN     "completedAt" TIMESTAMP(3),
ADD COLUMN     "estimatedTotalMinor" INTEGER,
ADD COLUMN     "supermarketId" TEXT;

-- CreateTable
CREATE TABLE "Expense" (
    "id" TEXT NOT NULL,
    "amountMinor" INTEGER NOT NULL,
    "currency" TEXT NOT NULL,
    "spentAt" TIMESTAMP(3) NOT NULL,
    "source" "ExpenseSource" NOT NULL DEFAULT 'MANUAL',
    "supermarketId" TEXT,
    "ingredientId" TEXT,
    "note" TEXT,
    "shoppingListId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Expense_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Expense_spentAt_idx" ON "Expense"("spentAt");

-- CreateIndex
CREATE INDEX "Expense_ingredientId_idx" ON "Expense"("ingredientId");

-- CreateIndex
CREATE INDEX "IngredientPrice_ingredientId_supermarketId_observedAt_idx" ON "IngredientPrice"("ingredientId", "supermarketId", "observedAt");

-- CreateIndex
CREATE INDEX "ShoppingList_supermarketId_idx" ON "ShoppingList"("supermarketId");

-- AddForeignKey
ALTER TABLE "ShoppingList" ADD CONSTRAINT "ShoppingList_supermarketId_fkey" FOREIGN KEY ("supermarketId") REFERENCES "Supermarket"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Expense" ADD CONSTRAINT "Expense_supermarketId_fkey" FOREIGN KEY ("supermarketId") REFERENCES "Supermarket"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Expense" ADD CONSTRAINT "Expense_ingredientId_fkey" FOREIGN KEY ("ingredientId") REFERENCES "Ingredient"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Expense" ADD CONSTRAINT "Expense_shoppingListId_fkey" FOREIGN KEY ("shoppingListId") REFERENCES "ShoppingList"("id") ON DELETE SET NULL ON UPDATE CASCADE;
