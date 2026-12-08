-- The trip snapshot records its currency. Completed lists take it from their
-- ESTIMATE expense, which was written with the same total.
ALTER TABLE "ShoppingList" ADD COLUMN "estimatedCurrency" TEXT;

UPDATE "ShoppingList" AS s
SET "estimatedCurrency" = e."currency"
FROM "Expense" AS e
WHERE e."shoppingListId" = s."id"
  AND e."source" = 'ESTIMATE'
  AND s."estimatedTotalMinor" IS NOT NULL;
