-- Reserve one nullable marker per user for the canonical current list. Null
-- values remain distinct, so users can keep any number of ordinary lists.
ALTER TABLE "ShoppingList" ADD COLUMN "currentMarker" BOOLEAN;

-- Preserve the existing oldest-list choice as each user's canonical list.
WITH ranked AS (
  SELECT
    "id",
    ROW_NUMBER() OVER (
      PARTITION BY "userId"
      ORDER BY "createdAt" ASC, "id" ASC
    ) AS position
  FROM "ShoppingList"
)
UPDATE "ShoppingList"
SET "currentMarker" = TRUE
FROM ranked
WHERE "ShoppingList"."id" = ranked."id"
  AND ranked.position = 1;

CREATE UNIQUE INDEX "ShoppingList_userId_currentMarker_key"
ON "ShoppingList"("userId", "currentMarker");
