-- Phase 4 (expense ledger): scope expenses per user, matching every other
-- top-level model. Existing rows are all ESTIMATE rows written inside the
-- shopping-list completion transaction, so userId is backfilled from the
-- related list; stray rows without a list are dropped.

ALTER TABLE "Expense" ADD COLUMN "userId" TEXT;

DELETE FROM "Expense"
WHERE NOT EXISTS (
  SELECT 1 FROM "ShoppingList" s WHERE s."id" = "Expense"."shoppingListId"
);

UPDATE "Expense"
SET "userId" = s."userId"
FROM "ShoppingList" s
WHERE "Expense"."shoppingListId" = s."id";

ALTER TABLE "Expense" ALTER COLUMN "userId" SET NOT NULL;

CREATE INDEX "Expense_userId_spentAt_idx" ON "Expense"("userId", "spentAt");
