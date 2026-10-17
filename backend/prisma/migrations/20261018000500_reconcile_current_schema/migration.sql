-- Bring databases created from the checked-in migration history, including
-- databases converted by the former one-off script, to the current Prisma schema.

CREATE TABLE IF NOT EXISTS "Supermarket" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "nameKey" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Supermarket_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "Supermarket_nameKey_key"
    ON "Supermarket"("nameKey");

ALTER TABLE "IngredientPrice"
    ADD COLUMN IF NOT EXISTS "supermarketId" TEXT;

DO $migration$
DECLARE
    has_legacy_supermarket BOOLEAN;
    missing_prices BIGINT;
    duplicate_prices BIGINT;
BEGIN
    SELECT EXISTS (
        SELECT 1
        FROM information_schema.columns
        WHERE table_schema = current_schema()
          AND table_name = 'IngredientPrice'
          AND column_name = 'supermarket'
    ) INTO has_legacy_supermarket;

    IF has_legacy_supermarket THEN
        INSERT INTO "Supermarket" ("id", "name", "nameKey", "createdAt", "updatedAt")
        SELECT
            gen_random_uuid()::text,
            MIN(BTRIM("supermarket")),
            LOWER(REGEXP_REPLACE(
                NORMALIZE(BTRIM("supermarket"), NFD),
                U&'[\0300-\036f]',
                '',
                'g'
            )),
            CURRENT_TIMESTAMP,
            CURRENT_TIMESTAMP
        FROM "IngredientPrice"
        WHERE NULLIF(BTRIM("supermarket"), '') IS NOT NULL
        GROUP BY LOWER(REGEXP_REPLACE(
            NORMALIZE(BTRIM("supermarket"), NFD),
            U&'[\0300-\036f]',
            '',
            'g'
        ))
        ON CONFLICT ("nameKey") DO NOTHING;

        UPDATE "IngredientPrice" AS price
        SET "supermarketId" = supermarket."id"
        FROM "Supermarket" AS supermarket
        WHERE price."supermarketId" IS NULL
          AND NULLIF(BTRIM(price."supermarket"), '') IS NOT NULL
          AND supermarket."nameKey" = LOWER(REGEXP_REPLACE(
              NORMALIZE(BTRIM(price."supermarket"), NFD),
              U&'[\0300-\036f]',
              '',
              'g'
          ));
    END IF;

    SELECT COUNT(*) INTO missing_prices
    FROM "IngredientPrice"
    WHERE "supermarketId" IS NULL;

    IF missing_prices > 0 THEN
        RAISE EXCEPTION
            '% IngredientPrice rows have no supermarketId; resolve legacy price data before retrying',
            missing_prices;
    END IF;

    SELECT COUNT(*) INTO duplicate_prices
    FROM (
        SELECT "ingredientId", "supermarketId"
        FROM "IngredientPrice"
        GROUP BY "ingredientId", "supermarketId"
        HAVING COUNT(*) > 1
    ) AS duplicates;

    IF duplicate_prices > 0 THEN
        RAISE EXCEPTION
            '% duplicate ingredient/supermarket price pairs would be lost; resolve them before retrying',
            duplicate_prices;
    END IF;
END
$migration$;

ALTER TABLE "IngredientPrice"
    ALTER COLUMN "supermarketId" SET NOT NULL;

DROP INDEX IF EXISTS "IngredientPrice_ingredientId_supermarket_key";
DROP INDEX IF EXISTS "PantryEntry_ingredientId_key";
DROP INDEX IF EXISTS "ShoppingListEntry_shoppingListId_ingredientId_key";

ALTER TABLE "IngredientPrice"
    DROP COLUMN IF EXISTS "supermarket";
ALTER TABLE "Ingredient"
    DROP COLUMN IF EXISTS "unit";

ALTER TABLE "Ingredient"
    ADD COLUMN IF NOT EXISTS "isStaple" BOOLEAN NOT NULL DEFAULT FALSE,
    ADD COLUMN IF NOT EXISTS "stapleFloorQty" DOUBLE PRECISION,
    ADD COLUMN IF NOT EXISTS "stapleFloorUnit" TEXT;

ALTER TABLE "PantryEntry"
    ALTER COLUMN "quantity" DROP NOT NULL,
    ALTER COLUMN "quantity" DROP DEFAULT,
    ADD COLUMN IF NOT EXISTS "unit" TEXT,
    ADD COLUMN IF NOT EXISTS "note" TEXT;

ALTER TABLE "ShoppingListEntry"
    ALTER COLUMN "quantity" DROP NOT NULL,
    ALTER COLUMN "quantity" DROP DEFAULT,
    ADD COLUMN IF NOT EXISTS "unit" TEXT,
    ADD COLUMN IF NOT EXISTS "note" TEXT;

DO $migration$
DECLARE
    category_exists BOOLEAN;
BEGIN
    SELECT EXISTS (
        SELECT 1
        FROM information_schema.columns
        WHERE table_schema = current_schema()
          AND table_name = 'Ingredient'
          AND column_name = 'category'
    ) INTO category_exists;

    IF category_exists THEN
        INSERT INTO "Category" ("id", "type", "name", "nameKey", "createdAt", "updatedAt")
        SELECT
            gen_random_uuid()::text,
            'INGREDIENT'::"CategoryType",
            MIN(BTRIM("category")),
            LOWER(REGEXP_REPLACE(
                NORMALIZE(BTRIM("category"), NFD),
                U&'[\0300-\036f]',
                '',
                'g'
            )),
            CURRENT_TIMESTAMP,
            CURRENT_TIMESTAMP
        FROM "Ingredient"
        WHERE NULLIF(BTRIM("category"), '') IS NOT NULL
        GROUP BY LOWER(REGEXP_REPLACE(
            NORMALIZE(BTRIM("category"), NFD),
            U&'[\0300-\036f]',
            '',
            'g'
        ))
        ON CONFLICT ("type", "nameKey") DO NOTHING;

        UPDATE "Ingredient" AS ingredient
        SET "categoryId" = category."id"
        FROM "Category" AS category
        WHERE ingredient."categoryId" IS NULL
          AND NULLIF(BTRIM(ingredient."category"), '') IS NOT NULL
          AND category."type" = 'INGREDIENT'
          AND category."nameKey" = LOWER(REGEXP_REPLACE(
              NORMALIZE(BTRIM(ingredient."category"), NFD),
              U&'[\0300-\036f]',
              '',
              'g'
          ));

        ALTER TABLE "Ingredient" DROP COLUMN "category";
    END IF;
END
$migration$;

DO $migration$
BEGIN
    IF EXISTS (
        SELECT 1
        FROM "Ingredient"
        GROUP BY LOWER(REGEXP_REPLACE(
            NORMALIZE(BTRIM("name"), NFD),
            U&'[\0300-\036f]',
            '',
            'g'
        ))
        HAVING COUNT(*) > 1
    ) THEN
        RAISE EXCEPTION
            'Ingredient names collide after normalization; resolve them before retrying';
    END IF;

    IF EXISTS (
        SELECT 1
        FROM "Category"
        GROUP BY "type", LOWER(REGEXP_REPLACE(
            NORMALIZE(BTRIM("name"), NFD),
            U&'[\0300-\036f]',
            '',
            'g'
        ))
        HAVING COUNT(*) > 1
    ) THEN
        RAISE EXCEPTION
            'Category names collide after normalization; resolve them before retrying';
    END IF;

    IF EXISTS (
        SELECT 1
        FROM "Supermarket"
        GROUP BY LOWER(REGEXP_REPLACE(
            NORMALIZE(BTRIM("name"), NFD),
            U&'[\0300-\036f]',
            '',
            'g'
        ))
        HAVING COUNT(*) > 1
    ) THEN
        RAISE EXCEPTION
            'Supermarket names collide after normalization; resolve them before retrying';
    END IF;

    UPDATE "Ingredient"
    SET "nameKey" = LOWER(REGEXP_REPLACE(
        NORMALIZE(BTRIM("name"), NFD),
        U&'[\0300-\036f]',
        '',
        'g'
    ));

    UPDATE "Category"
    SET "nameKey" = LOWER(REGEXP_REPLACE(
        NORMALIZE(BTRIM("name"), NFD),
        U&'[\0300-\036f]',
        '',
        'g'
    ));

    UPDATE "Supermarket"
    SET "nameKey" = LOWER(REGEXP_REPLACE(
        NORMALIZE(BTRIM("name"), NFD),
        U&'[\0300-\036f]',
        '',
        'g'
    ));
END
$migration$;

CREATE TABLE IF NOT EXISTS "CookLog" (
    "id" TEXT NOT NULL,
    "recipeId" TEXT NOT NULL,
    "cookedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "CookLog_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "IngredientPrice_supermarketId_idx"
    ON "IngredientPrice"("supermarketId");
CREATE UNIQUE INDEX IF NOT EXISTS "IngredientPrice_ingredientId_supermarketId_key"
    ON "IngredientPrice"("ingredientId", "supermarketId");
CREATE INDEX IF NOT EXISTS "CookLog_recipeId_cookedAt_idx"
    ON "CookLog"("recipeId", "cookedAt");

DO $migration$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conname = 'IngredientPrice_supermarketId_fkey'
          AND conrelid = '"IngredientPrice"'::regclass
    ) THEN
        ALTER TABLE "IngredientPrice"
            ADD CONSTRAINT "IngredientPrice_supermarketId_fkey"
            FOREIGN KEY ("supermarketId") REFERENCES "Supermarket"("id")
            ON DELETE RESTRICT ON UPDATE CASCADE;
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conname = 'CookLog_recipeId_fkey'
          AND conrelid = '"CookLog"'::regclass
    ) THEN
        ALTER TABLE "CookLog"
            ADD CONSTRAINT "CookLog_recipeId_fkey"
            FOREIGN KEY ("recipeId") REFERENCES "Recipe"("id")
            ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;
END
$migration$;
