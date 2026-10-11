import { randomUUID } from "node:crypto";
import { prisma } from "../src/lib/prisma.js";
import { normalizeName } from "../src/lib/normalizeName.js";

async function main() {
  // 1. Create Supermarket table if missing (matches Prisma schema)
  await prisma.$executeRawUnsafe(`
    CREATE TABLE IF NOT EXISTS "Supermarket" (
      "id" TEXT NOT NULL,
      "name" TEXT NOT NULL,
      "nameKey" TEXT NOT NULL,
      "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
      "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
      CONSTRAINT "Supermarket_pkey" PRIMARY KEY ("id")
    );
  `);
  await prisma.$executeRawUnsafe(`
    CREATE UNIQUE INDEX IF NOT EXISTS "Supermarket_nameKey_key" ON "Supermarket"("nameKey");
  `);

  // 2. Read existing price strings (old column may still exist)
  let priceRows: Array<{ id: string; supermarket: string }> = [];
  try {
    priceRows = await prisma.$queryRawUnsafe(
      `SELECT id, supermarket FROM "IngredientPrice" WHERE supermarket IS NOT NULL`,
    );
  } catch {
    console.log("No legacy supermarket column — nothing to backfill.");
    priceRows = [];
  }
  console.log(`Found ${priceRows.length} legacy price rows.`);

  // Group by nameKey, canonical name = MIN(original) for stable casing ("Lidl" over "lidl")
  const groups = new Map<string, { name: string; ids: string[] }>();
  const rowKey = new Map<string, string>();
  for (const row of priceRows) {
    const original = (row.supermarket ?? "").trim();
    if (!original) continue;
    const key = normalizeName(original);
    rowKey.set(row.id, key);
    const existing = groups.get(key);
    if (!existing) {
      groups.set(key, { name: original, ids: [row.id] });
    } else {
      if (original < existing.name) existing.name = original;
      existing.ids.push(row.id);
    }
  }
  console.log(`Distinct supermarkets: ${groups.size}`);

  // 3. Insert missing supermarkets
  for (const [nameKey, group] of groups) {
    const found: Array<{ id: string }> = await prisma.$queryRawUnsafe(
      `SELECT id FROM "Supermarket" WHERE "nameKey" = $1 LIMIT 1`,
      nameKey,
    );
    if (found.length === 0) {
      const id = randomUUID();
      await prisma.$executeRawUnsafe(
        `INSERT INTO "Supermarket" (id, name, "nameKey", "createdAt", "updatedAt") VALUES ($1, $2, $3, NOW(), NOW())`,
        id,
        group.name,
        nameKey,
      );
      console.log(`Created supermarket "${group.name}" (${nameKey})`);
    }
  }

  // Map nameKey -> supermarket id
  const supermarketRows: Array<{ id: string; nameKey: string }> =
    await prisma.$queryRawUnsafe(`SELECT id, "nameKey" FROM "Supermarket"`);
  const idByKey = new Map(supermarketRows.map((r) => [r.nameKey, r.id]));

  // 4. Add supermarketId column nullable if missing
  await prisma.$executeRawUnsafe(`
    ALTER TABLE "IngredientPrice" ADD COLUMN IF NOT EXISTS "supermarketId" TEXT;
  `);

  // 5. Backfill FK from legacy strings
  let updated = 0;
  for (const row of priceRows) {
    const key = rowKey.get(row.id);
    if (!key) continue;
    const supermarketId = idByKey.get(key);
    if (!supermarketId) continue;
    await prisma.$executeRawUnsafe(
      `UPDATE "IngredientPrice" SET "supermarketId" = $1 WHERE id = $2`,
      supermarketId,
      row.id,
    );
    updated++;
  }
  console.log(`Backfilled ${updated} rows.`);

  // 6. Fail loudly if any NULLs remain (don't drop data blindly)
  const nulls: Array<{ count: bigint }> = await prisma.$queryRawUnsafe(
    `SELECT COUNT(*)::bigint as count FROM "IngredientPrice" WHERE "supermarketId" IS NULL`,
  );
  const nullCount = Number(nulls[0]?.count ?? 0);
  console.log(`Rows with NULL supermarketId: ${nullCount}`);
  if (nullCount > 0) {
    throw new Error(
      `${nullCount} price rows could not be mapped — aborting before dropping columns.`,
    );
  }

  // 7. Swap constraints: drop old unique + columns, enforce NOT NULL + FK + indexes
  await prisma.$executeRawUnsafe(
    `DROP INDEX IF EXISTS "IngredientPrice_ingredientId_supermarket_key";`,
  );
  await prisma.$executeRawUnsafe(`
    ALTER TABLE "IngredientPrice" ALTER COLUMN "supermarketId" SET NOT NULL;
  `);
  // Legacy drift column from earlier migration (Ingredient.category string) — safe to drop, schema uses categoryId
  await prisma.$executeRawUnsafe(
    `ALTER TABLE "Ingredient" DROP COLUMN IF EXISTS "category";`,
  );
  await prisma.$executeRawUnsafe(`
    ALTER TABLE "IngredientPrice" DROP COLUMN IF EXISTS "supermarket";
  `);
  await prisma.$executeRawUnsafe(`
    CREATE INDEX IF NOT EXISTS "IngredientPrice_supermarketId_idx" ON "IngredientPrice"("supermarketId");
  `);
  await prisma.$executeRawUnsafe(`
    CREATE UNIQUE INDEX IF NOT EXISTS "IngredientPrice_ingredientId_supermarketId_key" ON "IngredientPrice"("ingredientId", "supermarketId");
  `);
  await prisma.$executeRawUnsafe(`
    DO $$ BEGIN
      IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'IngredientPrice_supermarketId_fkey'
      ) THEN
        ALTER TABLE "IngredientPrice"
          ADD CONSTRAINT "IngredientPrice_supermarketId_fkey"
          FOREIGN KEY ("supermarketId") REFERENCES "Supermarket"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
      END IF;
    END $$;
  `);

  console.log("Migration complete.");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
